const express = require('express');
const Url = require('../models/Url');
const Click = require('../models/Click');
const cache = require('../services/cache');
const { parseUserAgent } = require('../utils/userAgent');

const router = express.Router();

const CODE_PATTERN = /^[A-Za-z0-9_-]{1,10}$/;

async function lookup(shortCode){
    try{
        const cached = await cache.get(shortCode);
        if(cached) return cached;
    }catch(err){
        console.error('Cache read failed:', err.message);
    }

    const url = await Url.findByShortCode(shortCode);
    if(!url) return null;

    const entry = { id: url.id, originalUrl: url.original_url, expiresAt: url.expires_at };
    cache.set(shortCode, entry).catch(err => console.error('Cache write failed:', err.message));
    return entry;
}

// record analytics without delaying the redirect
function recordClick(req, urlId){
    const userAgent = req.get('user-agent') || null;
    Promise.all([
        Click.create({
            urlId,
            ipAddress: req.ip || null,
            userAgent,
            referrer: req.get('referer') || null,
            ...parseUserAgent(userAgent || ''),
        }),
        Url.incrementClickCount(urlId),
    ]).catch(err => console.error('Failed to record click:', err.message));
}

router.get('/:code', async (req, res, next) => {
    const { code } = req.params;
    if(!CODE_PATTERN.test(code)) return next();

    const entry = await lookup(code);
    if(!entry) return res.status(404).sendFile('404.html', { root: req.app.get('publicDir') });

    if(entry.expiresAt && new Date(entry.expiresAt) <= new Date()){
        return res.status(410).sendFile('404.html', { root: req.app.get('publicDir') });
    }

    recordClick(req, entry.id);
    res.redirect(302, entry.originalUrl);
});

module.exports = router;
