// Usage: node scripts/set-password.js admin@maison.com "NewStrongPassword"
const bcrypt = require('bcryptjs');
const { get, run, pool } = require('../src/db');

(async () => {
  const [email, password] = process.argv.slice(2);
  if (!email || !password || password.length < 10) {
    console.error('Usage: node scripts/set-password.js <email> "<password, 10+ chars>"');
    process.exit(1);
  }
  const user = await get('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
  if (!user) { console.error('No user with that email.'); process.exit(1); }
  await run('UPDATE users SET password_hash = ? WHERE id = ?', [bcrypt.hashSync(password, 10), user.id]);
  console.log('Password updated for', email);
  await pool.end();
})().catch((e) => { console.error(e.message); process.exit(1); });