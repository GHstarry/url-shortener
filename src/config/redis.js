const { createClient } = require('redis');

const redisClient = createClient({
    url: process.env.REDIS_URL,
    // fail fast instead of queueing commands while Redis is down,
    // so requests fall back to PostgreSQL rather than hanging
    disableOfflineQueue: true,
});

redisClient.on('error', (err) => {
    console.error('Redis error: ', err.message);
});

redisClient.on('connect', () => {
    console.log('Connected to Redis');
});

// connect when module loads
redisClient.connect().catch((err) => {
    console.error('Redis connection failed: ', err.message);
});

module.exports = redisClient;
