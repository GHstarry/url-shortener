const Url = require('../models/Url');
const cache = require('../services/cache');
const db = require('../config/database');

async function warmCache(){
    console.log('Warming cache with top URLs...');

    // get most-clicked URLs from last 24 hours
    const query = `
        SELECT u.short_code, u.original_url
        FROM urls u
        WHERE c.clicked_at > NOW() - INTERVAL '24 hours'
        GROUP BY u.id
        ORDER BY COUNT(*) DESC
        LIMIT 1000
    `;
    
    const result = await db.query(query); 

    if(result.rows.length > 0){
        await cache.setMany(result.rows.map(row => ({
            shortCode: row.short_code,
            originalUrl: row.original_url,
        })));
        console.log(`Cached ${result.rows.length} hot URLs`);
    }
}

module.exports = { warmCache };