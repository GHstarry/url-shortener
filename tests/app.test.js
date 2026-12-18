jest.mock('../src/models/Url', () => ({
    create: jest.fn(),
    findByShortCode: jest.fn(),
    incrementClickCount: jest.fn().mockResolvedValue(),
    deactivate: jest.fn().mockResolvedValue(),
}));
jest.mock('../src/models/Click', () => ({
    create: jest.fn().mockResolvedValue({ id: 1 }),
    getClicksByUrl: jest.fn().mockResolvedValue([]),
    getTopReferrers: jest.fn().mockResolvedValue([]),
    getDeviceBreakdown: jest.fn().mockResolvedValue([]),
    getBrowserBreakdown: jest.fn().mockResolvedValue([]),
}));
jest.mock('../src/services/cache', () => ({
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(),
    delete: jest.fn().mockResolvedValue(),
}));

const request = require('supertest');
const app = require('../src/app');
const Url = require('../src/models/Url');
const Click = require('../src/models/Click');
const cache = require('../src/services/cache');
const { encode, decode, randomCode } = require('../src/utils/base62');

const row = (overrides = {}) => ({
    id: 1,
    short_code: 'abc1234',
    original_url: 'https://example.com/',
    created_at: new Date().toISOString(),
    expires_at: null,
    click_count: '0',
    ...overrides,
});

beforeEach(() => jest.clearAllMocks());

describe('base62', () => {
    test('round-trips numbers', () => {
        for(const n of [0, 1, 61, 62, 12345, 987654321]) expect(decode(encode(n))).toBe(n);
    });

    test('randomCode uses the alphabet', () => {
        expect(randomCode()).toMatch(/^[0-9A-Za-z]{7}$/);
    });
});

describe('POST /api/urls', () => {
    test('creates a short link', async () => {
        Url.create.mockImplementation(async ({ shortCode, originalUrl }) => row({ short_code: shortCode, original_url: originalUrl }));

        const res = await request(app).post('/api/urls').send({ url: 'https://example.com' });

        expect(res.status).toBe(201);
        expect(res.body.originalUrl).toBe('https://example.com/');
        expect(res.body.shortUrl).toMatch(/\/[0-9A-Za-z]{7}$/);
    });

    test('rejects non-http URLs', async () => {
        const res = await request(app).post('/api/urls').send({ url: 'javascript:alert(1)' });
        expect(res.status).toBe(400);
        expect(Url.create).not.toHaveBeenCalled();
    });

    test('rejects invalid aliases', async () => {
        const res = await request(app).post('/api/urls').send({ url: 'https://example.com', customCode: 'a b' });
        expect(res.status).toBe(400);
    });

    test('returns 409 when the alias is taken', async () => {
        Url.create.mockRejectedValue(Object.assign(new Error('dup'), { code: '23505' }));
        const res = await request(app).post('/api/urls').send({ url: 'https://example.com', customCode: 'taken' });
        expect(res.status).toBe(409);
    });

    test('retries generated codes on collision', async () => {
        Url.create
            .mockRejectedValueOnce(Object.assign(new Error('dup'), { code: '23505' }))
            .mockImplementation(async ({ shortCode }) => row({ short_code: shortCode }));
        const res = await request(app).post('/api/urls').send({ url: 'https://example.com' });
        expect(res.status).toBe(201);
        expect(Url.create).toHaveBeenCalledTimes(2);
    });

    test('sets expiry', async () => {
        Url.create.mockImplementation(async ({ expiresAt }) => row({ expires_at: expiresAt }));
        const res = await request(app).post('/api/urls').send({ url: 'https://example.com', expiresInDays: '7' });
        expect(res.status).toBe(201);
        expect(Url.create.mock.calls[0][0].expiresAt).toBeInstanceOf(Date);
    });
});

describe('GET /:code', () => {
    test('redirects and records the click', async () => {
        Url.findByShortCode.mockResolvedValue(row());

        const res = await request(app).get('/abc1234').set('User-Agent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile Safari/604.1');

        expect(res.status).toBe(302);
        expect(res.headers.location).toBe('https://example.com/');
        expect(cache.set).toHaveBeenCalledWith('abc1234', { id: 1, originalUrl: 'https://example.com/', expiresAt: null });
        expect(Click.create).toHaveBeenCalledWith(expect.objectContaining({ urlId: 1, browser: 'Safari', os: 'iOS', deviceType: 'mobile' }));
        expect(Url.incrementClickCount).toHaveBeenCalledWith(1);
    });

    test('serves from cache', async () => {
        cache.get.mockResolvedValueOnce({ id: 2, originalUrl: 'https://cached.example/', expiresAt: null });
        const res = await request(app).get('/cached1');
        expect(res.headers.location).toBe('https://cached.example/');
        expect(Url.findByShortCode).not.toHaveBeenCalled();
    });

    test('falls back to the database when the cache errors', async () => {
        cache.get.mockRejectedValueOnce(new Error('redis down'));
        Url.findByShortCode.mockResolvedValue(row());
        const res = await request(app).get('/abc1234');
        expect(res.status).toBe(302);
    });

    test('404s unknown codes', async () => {
        Url.findByShortCode.mockResolvedValue(null);
        const res = await request(app).get('/nope');
        expect(res.status).toBe(404);
    });

    test('410s expired links', async () => {
        Url.findByShortCode.mockResolvedValue(row({ expires_at: new Date(Date.now() - 1000) }));
        const res = await request(app).get('/abc1234');
        expect(res.status).toBe(410);
        expect(Click.create).not.toHaveBeenCalled();
    });

    test('serves the UI at /', async () => {
        const res = await request(app).get('/');
        expect(res.status).toBe(200);
        expect(res.text).toContain('Shorten a link');
    });
});

describe('GET /api/urls/:code', () => {
    test('returns details and stats', async () => {
        Url.findByShortCode.mockResolvedValue(row({ click_count: '3' }));
        Click.getDeviceBreakdown.mockResolvedValue([{ device_type: 'mobile', clicks: '3' }]);

        const res = await request(app).get('/api/urls/abc1234');

        expect(res.status).toBe(200);
        expect(res.body.clickCount).toBe(3);
        expect(res.body.stats.devices).toEqual([{ label: 'mobile', clicks: 3 }]);
    });
});

describe('DELETE /api/urls/:code', () => {
    test('deactivates and evicts from cache', async () => {
        Url.findByShortCode.mockResolvedValue(row());
        const res = await request(app).delete('/api/urls/abc1234');
        expect(res.status).toBe(204);
        expect(Url.deactivate).toHaveBeenCalledWith(1);
        expect(cache.delete).toHaveBeenCalledWith('abc1234');
    });
});
