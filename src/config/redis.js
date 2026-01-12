const { createClient } = require('redis');

const redisClient = createClient({
    url: process.env.REDIS_URL,
});

redisClient.on('error', (err) => {
    console.error('Redis error: ', err);
});

redisClient.on('connect', () => {
    console.log('Connected to Redis');
});

// connect when module loads
(async () => {
    await redisClient.connect();
})();

module.exports = redisClient;

