const jwt = require('jsonwebtoken');
const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const sign = (u) => jwt.sign({ id: u.id, role: u.role, name: u.name }, SECRET, { expiresIn: '12h' });

function staff(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Staff login required.' });
  try { req.user = jwt.verify(token, SECRET); next(); }
  catch { res.status(401).json({ error: 'Session expired. Please log in again.' }); }
}
const adminOnly = (req, res, next) =>
  req.user && req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Manager access only.' });

// Throw from inside a transaction to return a clean HTTP error
class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const wrap = (fn) => (req, res) => {
  try { fn(req, res); }
  catch (e) { if (e instanceof HttpError) return res.status(e.code).json({ error: e.message }); console.error(e); res.status(500).json({ error: 'Something went wrong on our side.' }); }
};

module.exports = { sign, staff, adminOnly, HttpError, wrap };
