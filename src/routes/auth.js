const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { sign, staff, wrap } = require('../auth');

router.post('/login', wrap(async (req, res) => {
  const { email, password } = req.body || {};
  const row = await db.get('SELECT * FROM users WHERE email = ?', [(email || '').toLowerCase()]);
  if (!row || !bcrypt.compareSync(password || '', row.password_hash))
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  const user = { id: row.id, name: row.name, email: row.email, role: row.role };
  res.json({ token: sign(user), user });
}));
router.get('/me', staff, (req, res) => res.json({ user: req.user }));
module.exports = router;