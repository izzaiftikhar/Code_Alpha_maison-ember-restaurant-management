// Run once:  node scripts/migrate-sqlite-to-pg.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const { pool } = require('../src/db');

const root = path.join(__dirname, '..');
const candidates = [process.env.SQLITE_PATH, 'restaurant.db', 'data/restaurant.db', 'src/restaurant.db']
  .filter(Boolean).map((p) => path.resolve(root, p));
const dbFile = candidates.find((p) => fs.existsSync(p));
if (!dbFile) { console.error('restaurant.db not found. Set SQLITE_PATH in .env'); process.exit(1); }
console.log('Reading', dbFile);

const sqlite = new Database(dbFile, { readonly: true });
const ORDER = ['users', 'inventory', 'menu_items', 'recipe_items', 'tables', 'reservations', 'orders', 'order_items'];

(async () => {
  const client = await pool.connect();
  try {
    await client.query(fs.readFileSync(path.join(root, 'src/schema.sql'), 'utf8'));

    const { rows } = await client.query('SELECT COUNT(*)::int AS n FROM users');
    if (rows[0].n > 0) { console.error('Neon already has data. Aborting to avoid duplicates.'); process.exit(1); }

    await client.query('BEGIN');
    const report = {};

    for (const t of ORDER) {
      const data = sqlite.prepare(`SELECT * FROM "${t}"`).all();
      const { rows: cols } = await client.query(
        `SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`, [t]);
      const pgCols = new Set(cols.map((c) => c.column_name));
      for (const row of data) {
        const keys = Object.keys(row).filter((k) => pgCols.has(k));
        const sql = `INSERT INTO "${t}" (${keys.map((k) => `"${k}"`).join(',')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(',')})`;
        await client.query(sql, keys.map((k) => row[k]));
      }
      if (t !== 'recipe_items') {
        await client.query(
          `SELECT setval(pg_get_serial_sequence('"${t}"','id'), COALESCE((SELECT MAX(id) FROM "${t}"),1), (SELECT MAX(id) FROM "${t}") IS NOT NULL)`);
      }
      report[t] = data.length;
    }

    const fbFile = path.join(root, 'feedback.json');
    let fb = [];
    try { fb = JSON.parse(fs.readFileSync(fbFile, 'utf8')); } catch {}
    for (const f of fb) {
      await client.query('INSERT INTO feedback (id,name,rating,message,created) VALUES ($1,$2,$3,$4,$5)',
        [f.id, f.name, f.rating, f.message, f.created]);
    }
    report.feedback = fb.length;

    await client.query('COMMIT');
    console.table(report);
    console.log('Total SQLite rows:', Object.entries(report).filter(([k]) => k !== 'feedback').reduce((a, [, n]) => a + n, 0), '(expected 232) + feedback', fb.length);
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Migration failed, nothing was saved:', e.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
})();