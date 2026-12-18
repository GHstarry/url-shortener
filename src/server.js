require('dotenv').config();

const app = require('./app');
const { warmCache } = require('./utils/cacheWarmer');

const PORT = parseInt(process.env.PORT) || 3000;

app.listen(PORT, () => {
    console.log(`URL shortener listening on http://localhost:${PORT}`);
    warmCache().catch(err => console.error('Cache warm-up failed:', err.message));
});
