const path = require('path');
const express = require('express');
const apiRoutes = require('./routes/api');
const redirectRoutes = require('./routes/redirect');

const app = express();
const publicDir = path.join(__dirname, '..', 'public');

app.set('publicDir', publicDir);
app.set('trust proxy', process.env.TRUST_PROXY === 'true');

app.use(express.json({ limit: '10kb' }));
app.use(express.static(publicDir));

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api', apiRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));
app.use(redirectRoutes);

app.use((req, res) => res.status(404).sendFile('404.html', { root: publicDir }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    if(err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body.' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
});

module.exports = app;
