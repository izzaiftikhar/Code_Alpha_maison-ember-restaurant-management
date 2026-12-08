const db = require('./db');
const toMin = (t) => parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3, 5), 10);
const DURATION = 90;

// Tables big enough for the party and not overlapping another active reservation.
function freeTablesFor(date, time, party, ignoreId = 0) {
  const start = toMin(time), end = start + DURATION;
  const busy = new Set(db.prepare(`SELECT table_id, time, duration_min FROM reservations
      WHERE date = ? AND status IN ('booked','seated') AND id != ?`).all(date, ignoreId)
    .filter((r) => { const s = toMin(r.time), e = s + r.duration_min; return start < e && s < end; })
    .map((r) => r.table_id));
  return db.prepare('SELECT * FROM tables WHERE capacity >= ? ORDER BY capacity, number').all(party).filter((t) => !busy.has(t.id));
}
module.exports = { freeTablesFor, toMin, DURATION };
