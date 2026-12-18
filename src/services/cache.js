const redis = require('../config/redis');

const CACHE_TTL = parseInt(process.env.CACHE_TTL_SECONDS) || 86400; // 24 hours

const CACHE_PREFIX = 'url:';

// cached value: { id, originalUrl, expiresAt } so redirects can record clicks
// and honour expiry without touching the database
class CacheService {
    // get URL mapping from cache
    static async get(shortCode){
        const key = CACHE_PREFIX + shortCode;
        const value = await redis.get(key);
        return value ? JSON.parse(value) : null;
    }

    // store URL mapping in cache
    static async set(shortCode, entry, ttl = CACHE_TTL){
        const key = CACHE_PREFIX + shortCode;
        await redis.setEx(key, ttl, JSON.stringify(entry));
    }

    // remove URL from cache (when deactivated)
    static async delete(shortCode){
        const key = CACHE_PREFIX + shortCode;
        await redis.del(key);
    }

    // bulk cache population (for warming up cache)
    static async setMany(mappings){
        const pipeline = redis.multi();

        for(const{ shortCode, ...entry } of mappings){
            const key = CACHE_PREFIX + shortCode;
            pipeline.setEx(key, CACHE_TTL, JSON.stringify(entry));
        }

        await pipeline.exec();
    }

    // get cache statistics
    static async getStats(){
        const info = await redis.info('stats');
        const keyspace = await redis.info('keyspace');
        return { info, keyspace };
    }
}

module.exports = CacheService;
