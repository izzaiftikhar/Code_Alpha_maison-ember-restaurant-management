const router = require('express').Router();
const crypto = require('crypto');
const db = require('../db');
const { staff, HttpError, wrap } = require('../auth');
const { freeTablesFor, toMin, DURATION } = require('../availability');

const TZ = process.env.RESTAURANT_TZ || 'Asia/Karachi';
const OPEN = '12:00', LAST = '22:00';
const JOIN = `SELECT r.*, t.number AS table_number, t.capacity AS table_capacity FROM reservations r JOIN tables t ON t.id = r.table_id`;
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });

router.post('/', wrap(async (req, res) => {
  const { customer_name, phone, party_size, date, time, notes, table_id } = req.body || {};
  const party = parseInt(party_size, 10);
  if (!customer_name || !phone || !(party > 0)) throw new HttpError(400, 'Enter your name, phone number and party size.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !/^\d{2}:\d{2}$/.test(time || '')) throw new HttpError(400, 'Choose a valid date and time.');
  if (date < today()) throw new HttpError(400, 'Pick today or a future date.');
  if (toMin(time) < toMin(OPEN) || toMin(time) > toMin(LAST)) throw new HttpError(400, `We seat guests between ${OPEN} and ${LAST}.`);
  const maxCap = (await db.get('SELECT MAX(capacity) AS m FROM tables')).m || 0;
  if (party > maxCap) throw new HttpError(400, `For parties above ${maxCap}, please call us.`);

  const id = await db.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock(42)');          // serialise bookings, no double-booking
    const free = await freeTablesFor(date, time, party, tx);
    const table = table_id ? free.find((t) => t.id === Number(table_id)) : free[0];
    if (!table) throw new HttpError(409, 'No table is free at that time. Try another time or a smaller party.');
    const code = crypto.randomBytes(3).toString('hex').toUpperCase();
    return (await tx.get(`INSERT INTO reservations (code,table_id,customer_name,phone,party_size,"date","time",duration_min,notes) VALUES (?,?,?,?,?,?,?,?,?) RETURNING id`,
      [code, table.id, customer_name.trim(), phone.trim(), party, date, time, DURATION, notes || null])).id;
  });
  res.status(201).json(await db.get(`${JOIN} WHERE r.id = ?`, [id]));
}));

router.get('/lookup/:code', wrap(async (req, res) => {
  const r = await db.get(`${JOIN} WHERE r.code = ?`, [req.params.code.toUpperCase()]);
  r ? res.json(r) : res.status(404).json({ error: 'No reservation found for that code.' });
}));
router.post('/cancel', wrap(async (req, res) => {
  const r = await db.get('SELECT * FROM reservations WHERE code = ?', [String(req.body?.code || '').toUpperCase()]);
  if (!r) return res.status(404).json({ error: 'No reservation found for that code.' });
  if (r.status !== 'booked') return res.status(409).json({ error: `This reservation is already ${r.status.replace('_', ' ')}.` });
  await db.run(`UPDATE reservations SET status='cancelled' WHERE id = ?`, [r.id]);
  res.json({ ok: true });
}));

router.get('/', staff, wrap(async (req, res) => {
  const { date } = req.query;
  res.json(date
    ? await db.all(`${JOIN} WHERE r.date = ? ORDER BY r.time`, [date])
    : await db.all(`${JOIN} WHERE r.date >= ? ORDER BY r.date, r.time`, [today()]));
}));
router.patch('/:id/status', staff, wrap(async (req, res) => {
  const { status } = req.body || {};
  if (!['booked', 'seated', 'completed', 'cancelled', 'no_show'].includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  const r = await db.get('SELECT * FROM reservations WHERE id = ?', [req.params.id]);
  if (!r) return res.status(404).json({ error: 'Reservation not found.' });
  await db.transaction(async (tx) => {
    await tx.run('UPDATE reservations SET status = ? WHERE id = ?', [status, r.id]);
    if (status === 'seated') await tx.run(`UPDATE tables SET status='occupied' WHERE id = ?`, [r.table_id]);
    if (status === 'completed') {
      const open = await tx.get(`SELECT 1 FROM orders WHERE table_id = ? AND status NOT IN ('paid','cancelled')`, [r.table_id]);
      if (!open) await tx.run(`UPDATE tables SET status='free' WHERE id = ?`, [r.table_id]);
    }
  });
  res.json(await db.get(`${JOIN} WHERE r.id = ?`, [r.id]));
}));
module.exports = router;