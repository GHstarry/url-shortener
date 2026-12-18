const db = require('../config/database');

class Click{
    static async create(clickData){
        const query = `
            INSERT INTO clicks(
                url_id, ip_address, user_agent, referrer,
                browser, os, device_type, country_code, city
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING id
        `;
        
        const values = [
            clickData.urlId,
            clickData.ipAddress,
            clickData.userAgent,
            clickData.referrer,
            clickData.browser,
            clickData.os,
            clickData.deviceType,
            clickData.countryCode,
            clickData.city,
        ];

        const result = await db.query(query, values);
        return result.rows[0];
    }

    // batch insert for better performance
    static async createBatch(clicks){
        if(clicks.length === 0) return;

        const values = [];
        const placeholders = clicks.map((click, i) => {
            const offset = i * 9;
            values.push(
                click.urlId, click.ipAddress, click.userAgent, click.referrer,
                click.browser, click.os, click.deviceType, click.countryCode,
                click.city
            );
            return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8}, $${offset + 9})`;
        });

        const query = `
            INSERT INTO clicks(
                url_id, ip_address, user_agent, referrer,
                browser, os, device_type, country_code, city
            )
            VALUES ${placeholders.join(', ')}
        `;
        await db.query(query, values);
    }

    // analytics queries
    static async getClicksByUrl(urlId, days = 30){
        const query = `
            SELECT
                DATE_TRUNC('day', clicked_at) as date,
                count(*) as clicks
            FROM clicks
            WHERE url_id = $1 AND clicked_at > NOW() - $2 * INTERVAL '1 day'
            GROUP BY DATE_TRUNC('day', clicked_at)
            ORDER BY date
        `;
        const result = await db.query(query, [urlId, days]);
        return result.rows;
    }

    static async getTopReferrers(urlId, limit = 10){
        const query = `
            SELECT
                COALESCE(referrer, 'Direct') as referrer,
                COUNT(*) as clicks
            FROM clicks
            WHERE url_id = $1
            GROUP BY referrer
            ORDER BY clicks DESC
            LIMIT $2
            `;
            const result = await db.query(query, [urlId, limit])
            return result.rows;
    }

    static async getGeographicDistribution(urlId){
        const query = `
            SELECT
                country_code,
                COUNT(*) as clicks
            FROM clicks
            WHERE url_id = $1 AND country_code IS NOT NULL
            GROUP BY country_code
            ORDER BY clicks DESC
        `;
        const result = await db.query(query, [urlId]);
        return result.rows;
    }

    static async getDeviceBreakdown(urlId){
        const query = `
            SELECT
                device_type,
                COUNT(*) as clicks
            FROM clicks
            WHERE url_id = $1 AND device_type IS NOT NULL
            GROUP BY device_type
        `;
        const result = await db.query(query, [urlId]);
        return result.rows;
    }

    static async getBrowserBreakdown(urlId){
        const query = `
            SELECT
                browser,
                COUNT(*) as clicks
            FROM clicks
            WHERE url_id = $1 AND browser IS NOT NULL
            GROUP BY browser
            ORDER BY COUNT(*) DESC
            LIMIT 10
        `;
        const result = await db.query(query, [urlId]);
        return result.rows;
    }
}

module.exports = Click;