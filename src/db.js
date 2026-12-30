require('dotenv').config();
const { Pool, types } = require('pg');

types.setTypeParser(20, (v) => parseInt(v, 10));   // BIGINT / COUNT(*) -> number
types.setTypeParser(1114, (v) => v);               // TIMESTAMP -> plain string, like SQLite

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 5,
  keepAlive: true,
  idleTimeoutMillis: 300000,   // reuse connections; reconnecting to Neon is slow
});

// lets you keep writing SQLite-style "?" placeholders
const toPg = (sql) => { let i = 0; return sql.replace(/\?/g, () => `$${++i}`); };

const make = (q) => ({
  query: (sql, p = []) => q.query(toPg(sql), p),
  all:   async (sql, p = []) => (await q.query(toPg(sql), p)).rows,
  get:   async (sql, p = []) => (await q.query(toPg(sql), p)).rows[0],
  run:   async (sql, p = []) => q.query(toPg(sql), p),
});

async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(make(client));
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

module.exports = { pool, transaction, ...make(pool) };
// usage: const { all, get, run, transaction } = require('../db');
// INSERT ... RETURNING id  -> (await get('INSERT ... RETURNING id', [..])).id