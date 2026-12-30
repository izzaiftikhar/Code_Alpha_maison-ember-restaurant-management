const express = require('express');
const path = require('path');
const { all, run } = require('./src/db');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

/* ---------- guest feedback ---------- */
app.get('/api/feedback', async (_req, res, next) => {
  try {
    const rows = await all('SELECT id, name, rating, message, created FROM feedback ORDER BY created DESC, id DESC LIMIT 3');
    res.json(rows.reverse());
  } catch (e) { next(e); }
});

app.post('/api/feedback', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim().slice(0, 60);
    const message = String(req.body.message || '').trim().slice(0, 500);
    const rating = Math.round(Number(req.body.rating));
    if (name.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
    if (!(rating >= 1 && rating <= 5)) return res.status(400).json({ error: 'Please choose a star rating.' });
    if (message.length < 10) return res.status(400).json({ error: 'Please write at least 10 characters.' });
    await run('INSERT INTO feedback (id, name, rating, message, created) VALUES (?, ?, ?, ?, ?)',
      [Date.now(), name, rating, message, new Date().toISOString()]);
    res.status(201).json({ ok: true });
  } catch (e) { next(e); }
});

/* ---------- existing API routes ---------- */
app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/menu', require('./src/routes/menu'));
app.use('/api/tables', require('./src/routes/tables'));
app.use('/api/reservations', require('./src/routes/reservations'));
app.use('/api/orders', require('./src/routes/orders'));
app.use('/api/inventory', require('./src/routes/inventory'));
app.use('/api/reports', require('./src/routes/reports'));
app.use('/api', require('./src/routes/extra'));

/* ---------- fallbacks (must stay last) ---------- */
app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Something went wrong on our side.' }); });

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`Restaurant Management System running at http://localhost:${PORT}`));
}
module.exports = app;