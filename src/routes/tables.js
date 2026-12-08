const router = require('express').Router();
const db = require('../db');
const { staff, adminOnly } = require('../auth');
const { freeTablesFor } = require('../availability');

router.get('/', (req, res) => res.json(db.prepare('SELECT * FROM tables ORDER BY number').all()));

// Table availability check: /api/tables/availability?date=YYYY-MM-DD&time=HH:MM&party=4
router.get('/availability', (req, res) => {
  const { date, time, party } = req.query;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !/^\d{2}:\d{2}$/.test(time || '') || !(parseInt(party, 10) > 0))
    return res.status(400).json({ error: 'Provide date (YYYY-MM-DD), time (HH:MM) and party size.' });
  const free = freeTablesFor(date, time, parseInt(party, 10));
  res.json({ available: free.length > 0, tables: free });
});

router.post('/', staff, adminOnly, (req, res) => {
  const { number, capacity } = req.body || {};
  if (!(number > 0) || !(capacity > 0)) return res.status(400).json({ error: 'Table number and capacity are required.' });
  try { res.status(201).json(db.prepare('SELECT * FROM tables WHERE id = ?').get(db.prepare('INSERT INTO tables (number,capacity) VALUES (?,?)').run(number, capacity).lastInsertRowid)); }
  catch { res.status(409).json({ error: 'That table number already exists.' }); }
});
router.patch('/:id', staff, (req, res) => {
  const { status } = req.body || {};
  if (!['free', 'occupied'].includes(status)) return res.status(400).json({ error: 'Status must be free or occupied.' });
  db.prepare('UPDATE tables SET status = ? WHERE id = ?').run(status, req.params.id);
  res.json(db.prepare('SELECT * FROM tables WHERE id = ?').get(req.params.id));
});
router.delete('/:id', staff, adminOnly, (req, res) => {
  try { db.prepare('DELETE FROM tables WHERE id = ?').run(req.params.id); res.json({ ok: true }); }
  catch { res.status(409).json({ error: 'This table has reservations or orders on record.' }); }
});
module.exports = router;
