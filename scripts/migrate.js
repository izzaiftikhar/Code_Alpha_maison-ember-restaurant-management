const fs = require('fs');
const { pool } = require('../src/db');
pool.query(fs.readFileSync(__dirname + '/../src/extra.sql', 'utf8'))
  .then(() => console.log('New tables are ready.'))
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => pool.end());
