require('dotenv').config();

const fs = require('fs');
const path = require('path');
const db = require('../src/config/database');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations');

async function migrate(){
    await db.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            name TEXT PRIMARY KEY,
            applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        )
    `);

    const applied = new Set((await db.query('SELECT name FROM schema_migrations')).rows.map(r => r.name));
    const files = fs.readdirSync(MIGRATIONS_DIR).filter(f => f.endsWith('.sql')).sort();

    for(const file of files){
        if(applied.has(file)) continue;

        const client = await db.getClient();
        try{
            await client.query('BEGIN');
            await client.query(fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'));
            await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
            await client.query('COMMIT');
            console.log(`Applied ${file}`);
        }catch(err){
            await client.query('ROLLBACK');
            throw new Error(`${file}: ${err.message}`);
        }finally{
            client.release();
        }
    }
    console.log('Migrations up to date');
}

migrate()
    .catch(err => {
        console.error('Migration failed:', err.message);
        process.exitCode = 1;
    })
    .finally(() => db.pool.end());
