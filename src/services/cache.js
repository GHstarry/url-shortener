const redis = require('../config/redis');

const CACHE_TTL = parseInt(process.env.CACHE_TTL_SECONDS) || 86400; // 24 hours

const CACHE_PREFIX = 'url:';

class CacheService {
    // get original URL from cache
    static async get(shortCode){
        const key = CACHE_PREFIX + shortCode;
        return await redis.get(key);
    }

    // store URL mapping in cache
    static async set(shortCode, originalUrl, ttl = CACHE_TTL){
        const key = CACHE_PREFIX + shortCode;
        await redis.setEx(key, ttl, originalUrl);
    }

    // remove URL from cache (when deactivated)
    static async delete(shortCode){
        const key = CACHE_PREFIX + shortCode;
        await redis.del(key);
    }

    // bulk cache population (for warming up cache)
    static async setMany(mappings){
        const pipeline = redis.multi();

        for(const{ shortCode, originalUrl } of mappings){
            const key = CACHE_PREFIX + shortCode;
            pipeline.setEx(key, CACHE_TTL, originalUrl);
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