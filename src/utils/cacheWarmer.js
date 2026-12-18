const cache = require('../services/cache');
const db = require('../config/database');

async function warmCache(){
    console.log('Warming cache with top URLs...');

    // get most-clicked active URLs from last 24 hours
    const query = `
        SELECT u.id, u.short_code, u.original_url, u.expires_at
        FROM urls u
        JOIN clicks c ON c.url_id = u.id
        WHERE c.clicked_at > NOW() - INTERVAL '24 hours'
          AND u.is_active = true
          AND (u.expires_at IS NULL OR u.expires_at > NOW())
        GROUP BY u.id
        ORDER BY COUNT(*) DESC
        LIMIT 1000
    `;
    
    const result = await db.query(query); 

    if(result.rows.length > 0){
        await cache.setMany(result.rows.map(row => ({
            shortCode: row.short_code,
            id: row.id,
            originalUrl: row.original_url,
            expiresAt: row.expires_at,
        })));
        console.log(`Cached ${result.rows.length} hot URLs`);
    }
}

module.exports = { warmCache };
