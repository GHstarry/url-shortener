const db = require('../config/database');

class Url{
    static async create({ shortCode, originalUrl, userId = null, expiresAt = null}){
        const query = `
            INSERT INTO urls (short_code, original_url, user_id, expires_at)
            VALUES ($1, $2, $3, $4)
            RETURNING id, short_code, original_url, created_at, expires_at, click_count
            `;
            const values = [shortCode, originalUrl, userId, expiresAt];
            const result = await db.query(query, values);
            return result.rows[0];
    }

    static async findByShortCode(shortCode){
        const query = `
            SELECT id, short_code, original_url, created_at, expires_at, is_active, click_count
            FROM urls
            WHERE short_code = $1 AND is_active = true
            `;
            const result = await db.query(query, [shortCode]);
            return result.rows[0] || null;
    }

    static async findById(id){
        const query = `SELECT * FROM urls WHERE id = $1`;
        const result = await db.query(query, [id]);
        return result.rows[0] || null;
    }

    static async incrementClickCount(id){
        const query = `
        UPDATE urls
        SET click_count = click_count + 1
        WHERE id = $1
        `;
        await db.query(query, [id]);
    }

    static async shortCodeExists(shortCode){
        const query = `SELECT 1 FROM urls WHERE short_code = $1 LIMIT 1`;
        const result = await db.query(query, [shortCode]);
        return result.rows.length > 0;
    }

    static async findByUserId(userId, limit = 50, offset = 0){
        const query = `
        SELECT id, short_code, original_url, created_at, click_count
        FROM urls
        WHERE user_id = $1 AND is_active = true
        ORDER BY created_at DESC
        LIMIT $2 OFFSET $3
        `;
        const result = await db.query(query, [userId, limit, offset]);
        return result.rows;
    }

    static async deactivate(id){
        const query = `UPDATE urls SET is_active = false WHERE id = $1`;
        await db.query(query, [id]);
    }
}

module.exports = Url;