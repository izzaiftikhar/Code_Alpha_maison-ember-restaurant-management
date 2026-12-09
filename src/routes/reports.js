const router = require('express').Router();
const db = require('../db');
const { staff, adminOnly, wrap } = require('../auth');

const TZ = process.env.RESTAURANT_TZ || 'Asia/Karachi';
const LOCAL = (col) => `((${col} AT TIME ZONE 'UTC') AT TIME ZONE '${TZ}')`;
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
router.use(staff, adminOnly);

// /api/reports/daily?date=YYYY-MM-DD  (cancelled orders excluded)
router.get('/daily', wrap(async (req, res) => {
  const date = req.query.date || today();
  const base = `FROM orders WHERE ${LOCAL('created_at')}::date = ? AND status != 'cancelled'`;
  const t = await db.get(`SELECT COUNT(*) AS orders, COALESCE(SUM(total),0) AS revenue,
      COALESCE(SUM(CASE WHEN status='paid' THEN total END),0) AS collected ${base}`, [date]);
  const top = await db.all(`SELECT oi.name, SUM(oi.qty) AS qty, SUM(oi.qty*oi.unit_price) AS revenue FROM order_items oi
      JOIN orders o ON o.id = oi.order_id WHERE ${LOCAL('o.created_at')}::date = ? AND o.status != 'cancelled'
      GROUP BY oi.name ORDER BY qty DESC LIMIT 5`, [date]);
  const byHour = await db.all(`SELECT to_char(${LOCAL('created_at')}, 'HH24') AS hour, COUNT(*) AS orders, SUM(total) AS revenue ${base} GROUP BY 1 ORDER BY 1`, [date]);
  const byType = await db.all(`SELECT type, COUNT(*) AS orders, SUM(total) AS revenue ${base} GROUP BY type`, [date]);
  res.json({ date, orders: t.orders, revenue: t.revenue, collected: t.collected,
    average_order: t.orders ? Math.round(t.revenue / t.orders) : 0, top_items: top, by_hour: byHour, by_type: byType });
}));

router.get('/stock-alerts', wrap(async (req, res) => {
  res.json(await db.all(`SELECT *, (stock <= 0) AS "out" FROM inventory WHERE stock <= reorder_level
    ORDER BY (stock / NULLIF(reorder_level,0)) ASC NULLS FIRST, name`));
}));
module.exports = router;