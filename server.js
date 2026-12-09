const express = require('express');
const fs = require('fs');
const path = require('path');
require('./src/db');
require('./src/seed');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

/* ---------- guest feedback ---------- */
const FEEDBACK_FILE = path.join(__dirname, 'feedback.json');
const readFeedback = () => {
  try { return JSON.parse(fs.readFileSync(FEEDBACK_FILE, 'utf8')); }
  catch { return []; }
};

app.get('/api/feedback', (_req, res) => res.json(readFeedback().slice(-3)));

app.post('/api/feedback', (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 60);
  const message = String(req.body.message || '').trim().slice(0, 500);
  const rating = Math.round(Number(req.body.rating));
  if (name.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
  if (!(rating >= 1 && rating <= 5)) return res.status(400).json({ error: 'Please choose a star rating.' });
  if (message.length < 10) return res.status(400).json({ error: 'Please write at least 10 characters.' });
  const list = readFeedback();
  list.push({ id: Date.now(), name, rating, message, created: new Date().toISOString() });
  fs.writeFileSync(FEEDBACK_FILE, JSON.stringify(list, null, 2));
  res.status(201).json({ ok: true });
});

/* ---------- existing API routes ---------- */
app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/menu', require('./src/routes/menu'));
app.use('/api/tables', require('./src/routes/tables'));
app.use('/api/reservations', require('./src/routes/reservations'));
app.use('/api/orders', require('./src/routes/orders'));
app.use('/api/inventory', require('./src/routes/inventory'));
app.use('/api/reports', require('./src/routes/reports'));

/* ---------- fallbacks (must stay last) ---------- */
app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Something went wrong on our side.' }); });

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Restaurant Management System running at http://localhost:${PORT}`));