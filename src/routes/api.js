const express = require('express');
const Url = require('../models/Url');
const Click = require('../models/Click');
const cache = require('../services/cache');
const { randomCode } = require('../utils/base62');

const router = express.Router();

const CODE_PATTERN = /^[A-Za-z0-9_-]{3,10}$/;
const RESERVED_CODES = new Set(['api', 'health']);
const MAX_GENERATE_ATTEMPTS = 5;

function shortUrlFor(req, shortCode){
    const base = process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
    return `${base.replace(/\/$/, '')}/${shortCode}`;
}

function serialize(req, url){
    return {
        shortCode: url.short_code,
        shortUrl: shortUrlFor(req, url.short_code),
        originalUrl: url.original_url,
        createdAt: url.created_at,
        expiresAt: url.expires_at,
        clickCount: Number(url.click_count || 0),
    };
}

function parseTargetUrl(value){
    if(typeof value !== 'string' || value.length > 2048) return null;
    try{
        const parsed = new URL(value.trim());
        return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : null;
    }catch{
        return null;
    }
}

// POST /api/urls  { url, customCode?, expiresInDays? }
router.post('/urls', async (req, res) => {
    const { url, customCode, expiresInDays } = req.body || {};

    const originalUrl = parseTargetUrl(url);
    if(!originalUrl){
        return res.status(400).json({ error: 'Enter a valid http(s) URL.' });
    }

    let expiresAt = null;
    if(expiresInDays !== undefined && expiresInDays !== null && expiresInDays !== ''){
        const days = Number(expiresInDays);
        if(!Number.isInteger(days) || days < 1 || days > 3650){
            return res.status(400).json({ error: 'Expiry must be a whole number of days between 1 and 3650.' });
        }
        expiresAt = new Date(Date.now() + days * 86400000);
    }

    if(customCode){
        if(!CODE_PATTERN.test(customCode) || RESERVED_CODES.has(customCode.toLowerCase())){
            return res.status(400).json({ error: 'Custom alias must be 3–10 letters, numbers, "-" or "_".' });
        }
        try{
            const created = await Url.create({ shortCode: customCode, originalUrl, expiresAt });
            return res.status(201).json(serialize(req, created));
        }catch(err){
            if(err.code === '23505') return res.status(409).json({ error: 'That alias is already taken.' });
            throw err;
        }
    }

    for(let attempt = 0; attempt < MAX_GENERATE_ATTEMPTS; attempt++){
        try{
            const created = await Url.create({ shortCode: randomCode(), originalUrl, expiresAt });
            return res.status(201).json(serialize(req, created));
        }catch(err){
            if(err.code !== '23505') throw err; // retry only on short code collision
        }
    }
    res.status(503).json({ error: 'Could not generate a unique short code. Try again.' });
});

// GET /api/urls/:code  -> link details plus analytics
router.get('/urls/:code', async (req, res) => {
    const url = await Url.findByShortCode(req.params.code);
    if(!url) return res.status(404).json({ error: 'Link not found.' });

    const [daily, referrers, devices, browsers] = await Promise.all([
        Click.getClicksByUrl(url.id, 30),
        Click.getTopReferrers(url.id, 5),
        Click.getDeviceBreakdown(url.id),
        Click.getBrowserBreakdown(url.id),
    ]);

    const toCounts = (rows, key) => rows.map(row => ({ label: row[key], clicks: Number(row.clicks) }));

    res.json({
        ...serialize(req, url),
        stats: {
            daily: daily.map(row => ({ date: row.date, clicks: Number(row.clicks) })),
            referrers: toCounts(referrers, 'referrer'),
            devices: toCounts(devices, 'device_type'),
            browsers: toCounts(browsers, 'browser'),
        },
    });
});

// DELETE /api/urls/:code  -> deactivate link
router.delete('/urls/:code', async (req, res) => {
    const url = await Url.findByShortCode(req.params.code);
    if(!url) return res.status(404).json({ error: 'Link not found.' });

    await Url.deactivate(url.id);
    try{
        await cache.delete(url.short_code);
    }catch(err){
        console.error('Cache delete failed:', err.message);
    }
    res.status(204).end();
});

module.exports = router;
