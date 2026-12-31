const router = require('express').Router();
const db = require('../db');
const { staff, adminOnly, wrap } = require('../auth');
const { freeTablesFor } = require('../availability');

router.get('/', wrap(async (req, res) => res.json(await db.all('SELECT * FROM tables ORDER BY number'))));

// /api/tables/availability?date=YYYY-MM-DD&time=HH:MM&party=4
router.get('/availability', wrap(async (req, res) => {
  const { date, time, party } = req.query;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !/^\d{2}:\d{2}$/.test(time || '') || !(parseInt(party, 10) > 0))
    return res.status(400).json({ error: 'Provide date (YYYY-MM-DD), time (HH:MM) and party size.' });
  const free = await freeTablesFor(date, time, parseInt(party, 10), db, 0, String(req.query.hold || ''));
  res.json({ available: free.length > 0, tables: free });
}));

router.post('/', staff, adminOnly, wrap(async (req, res) => {
  const { number, capacity } = req.body || {};
  if (!(number > 0) || !(capacity > 0)) return res.status(400).json({ error: 'Table number and capacity are required.' });
  try {
    res.status(201).json(await db.get('INSERT INTO tables (number,capacity) VALUES (?,?) RETURNING *', [number, capacity]));
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'That table number already exists.' });
    throw e;
  }
}));
router.patch('/:id', staff, wrap(async (req, res) => {
  const { status } = req.body || {};
  if (!['free', 'occupied'].includes(status)) return res.status(400).json({ error: 'Status must be free or occupied.' });
  await db.run('UPDATE tables SET status = ? WHERE id = ?', [status, req.params.id]);
  res.json(await db.get('SELECT * FROM tables WHERE id = ?', [req.params.id]));
}));
router.delete('/:id', staff, adminOnly, wrap(async (req, res) => {
  try { await db.run('DELETE FROM tables WHERE id = ?', [req.params.id]); res.json({ ok: true }); }
  catch (e) {
    if (e.code === '23503') return res.status(409).json({ error: 'This table has reservations or orders on record.' });
    throw e;
  }
}));
module.exports = router;