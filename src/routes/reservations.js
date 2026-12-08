const router = require('express').Router();
const crypto = require('crypto');
const db = require('../db');
const { staff, HttpError, wrap } = require('../auth');
const { freeTablesFor, toMin, DURATION } = require('../availability');

const OPEN = '12:00', LAST = '22:00';
const JOIN = `SELECT r.*, t.number AS table_number, t.capacity AS table_capacity FROM reservations r JOIN tables t ON t.id = r.table_id`;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// Book a table (public)
router.post('/', wrap((req, res) => {
  const { customer_name, phone, party_size, date, time, notes, table_id } = req.body || {};
  const party = parseInt(party_size, 10);
  if (!customer_name || !phone || !(party > 0)) throw new HttpError(400, 'Enter your name, phone number and party size.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !/^\d{2}:\d{2}$/.test(time || '')) throw new HttpError(400, 'Choose a valid date and time.');
  if (date < today()) throw new HttpError(400, 'Pick today or a future date.');
  if (toMin(time) < toMin(OPEN) || toMin(time) > toMin(LAST)) throw new HttpError(400, `We seat guests between ${OPEN} and ${LAST}.`);
  const maxCap = db.prepare('SELECT MAX(capacity) m FROM tables').get().m || 0;
  if (party > maxCap) throw new HttpError(400, `For parties above ${maxCap}, please call us.`);

  const id = db.transaction(() => {
    const free = freeTablesFor(date, time, party);
    const table = table_id ? free.find((t) => t.id === Number(table_id)) : free[0];
    if (!table) throw new HttpError(409, 'No table is free at that time. Try another time or a smaller party.');
    const code = crypto.randomBytes(3).toString('hex').toUpperCase();
    return db.prepare(`INSERT INTO reservations (code,table_id,customer_name,phone,party_size,date,time,duration_min,notes) VALUES (?,?,?,?,?,?,?,?,?)`)
      .run(code, table.id, customer_name.trim(), phone.trim(), party, date, time, DURATION, notes || null).lastInsertRowid;
  })();
  res.status(201).json(db.prepare(`${JOIN} WHERE r.id = ?`).get(id));
}));

// Look up / cancel by confirmation code (public)
router.get('/lookup/:code', (req, res) => {
  const r = db.prepare(`${JOIN} WHERE r.code = ?`).get(req.params.code.toUpperCase());
  r ? res.json(r) : res.status(404).json({ error: 'No reservation found for that code.' });
});
router.post('/cancel', (req, res) => {
  const r = db.prepare('SELECT * FROM reservations WHERE code = ?').get(String(req.body?.code || '').toUpperCase());
  if (!r) return res.status(404).json({ error: 'No reservation found for that code.' });
  if (r.status !== 'booked') return res.status(409).json({ error: `This reservation is already ${r.status.replace('_', ' ')}.` });
  db.prepare(`UPDATE reservations SET status='cancelled' WHERE id = ?`).run(r.id);
  res.json({ ok: true });
});

// Staff
router.get('/', staff, (req, res) => {
  const { date } = req.query;
  res.json(date ? db.prepare(`${JOIN} WHERE r.date = ? ORDER BY r.time`).all(date) : db.prepare(`${JOIN} WHERE r.date >= ? ORDER BY r.date, r.time`).all(today()));
});
router.patch('/:id/status', staff, (req, res) => {
  const { status } = req.body || {};
  if (!['booked', 'seated', 'completed', 'cancelled', 'no_show'].includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  const r = db.prepare('SELECT * FROM reservations WHERE id = ?').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'Reservation not found.' });
  db.transaction(() => {
    db.prepare('UPDATE reservations SET status = ? WHERE id = ?').run(status, r.id);
    if (status === 'seated') db.prepare(`UPDATE tables SET status='occupied' WHERE id = ?`).run(r.table_id);
    if (status === 'completed') {
      const open = db.prepare(`SELECT 1 FROM orders WHERE table_id = ? AND status NOT IN ('paid','cancelled')`).get(r.table_id);
      if (!open) db.prepare(`UPDATE tables SET status='free' WHERE id = ?`).run(r.table_id);
    }
  })();
  res.json(db.prepare(`${JOIN} WHERE r.id = ?`).get(r.id));
});
module.exports = router;
