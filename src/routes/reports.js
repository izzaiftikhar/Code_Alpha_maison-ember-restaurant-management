const router = require('express').Router();
const db = require('../db');
const { staff, adminOnly } = require('../auth');

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
router.use(staff, adminOnly);

// Daily sales: /api/reports/daily?date=YYYY-MM-DD  (cancelled orders excluded)
router.get('/daily', (req, res) => {
  const date = req.query.date || today();
  const base = `FROM orders WHERE date(created_at,'localtime') = ? AND status != 'cancelled'`;
  const t = db.prepare(`SELECT COUNT(*) orders, COALESCE(SUM(total),0) revenue,
      COALESCE(SUM(CASE WHEN status='paid' THEN total END),0) collected ${base}`).get(date);
  const top = db.prepare(`SELECT oi.name, SUM(oi.qty) qty, SUM(oi.qty*oi.unit_price) revenue FROM order_items oi
      JOIN orders o ON o.id = oi.order_id WHERE date(o.created_at,'localtime') = ? AND o.status != 'cancelled'
      GROUP BY oi.name ORDER BY qty DESC LIMIT 5`).all(date);
  const byHour = db.prepare(`SELECT strftime('%H', created_at,'localtime') hour, COUNT(*) orders, SUM(total) revenue ${base} GROUP BY hour ORDER BY hour`).all(date);
  const byType = db.prepare(`SELECT type, COUNT(*) orders, SUM(total) revenue ${base} GROUP BY type`).all(date);
  res.json({ date, orders: t.orders, revenue: t.revenue, collected: t.collected,
    average_order: t.orders ? Math.round(t.revenue / t.orders) : 0, top_items: top, by_hour: byHour, by_type: byType });
});

// Low and out-of-stock ingredients
router.get('/stock-alerts', (req, res) => {
  res.json(db.prepare('SELECT *, (stock <= 0) AS out FROM inventory WHERE stock <= reorder_level ORDER BY (stock * 1.0 / NULLIF(reorder_level,0)), name').all());
});
module.exports = router;
