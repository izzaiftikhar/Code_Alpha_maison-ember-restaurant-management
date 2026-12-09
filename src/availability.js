const db = require('./db');
const toMin = (t) => parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3, 5), 10);
const DURATION = 90;

// Tables big enough for the party and not overlapping another active reservation.
// q = db or a transaction object.
async function freeTablesFor(date, time, party, q = db, ignoreId = 0) {
  const start = toMin(time), end = start + DURATION;
  const rows = await q.all(`SELECT table_id, "time", duration_min FROM reservations
      WHERE "date" = ? AND status IN ('booked','seated') AND id != ?`, [date, ignoreId]);
  const busy = new Set(rows
    .filter((r) => { const s = toMin(r.time), e = s + r.duration_min; return start < e && s < end; })
    .map((r) => r.table_id));
  const tables = await q.all('SELECT * FROM tables WHERE capacity >= ? ORDER BY capacity, number', [party]);
  return tables.filter((t) => !busy.has(t.id));
}
module.exports = { freeTablesFor, toMin, DURATION };