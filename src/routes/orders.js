const router = require('express').Router();
const db = require('../db');
const { staff, HttpError, wrap } = require('../auth');
const { deduct, restore } = require('../stock');

const FLOW = { pending: ['preparing', 'cancelled'], preparing: ['ready', 'cancelled'], ready: ['served', 'cancelled'], served: ['paid', 'cancelled'], paid: [], cancelled: [] };
const full = (id) => {
  const o = db.prepare(`SELECT o.*, t.number AS table_number FROM orders o LEFT JOIN tables t ON t.id = o.table_id WHERE o.id = ?`).get(id);
  if (o) o.items = db.prepare('SELECT menu_item_id, name, qty, unit_price FROM order_items WHERE order_id = ?').all(id);
  return o;
};
const releaseTable = (tableId) => {
  if (!tableId) return;
  const open = db.prepare(`SELECT 1 FROM orders WHERE table_id = ? AND status NOT IN ('paid','cancelled')`).get(tableId);
  const seated = db.prepare(`SELECT 1 FROM reservations WHERE table_id = ? AND status = 'seated'`).get(tableId);
  if (!open && !seated) db.prepare(`UPDATE tables SET status='free' WHERE id = ?`).run(tableId);
};

// Place an order (public: customers at a table or takeaway; also used by staff)
router.post('/', wrap((req, res) => {
  const { type = 'dine-in', table_id, customer_name, notes, items } = req.body || {};
  if (!['dine-in', 'takeaway'].includes(type)) throw new HttpError(400, 'Order type must be dine-in or takeaway.');
  if (!customer_name || !customer_name.trim()) throw new HttpError(400, 'Enter a name for the order.');
  if (!Array.isArray(items) || !items.length) throw new HttpError(400, 'Add at least one dish to your order.');
  if (type === 'dine-in' && !table_id) throw new HttpError(400, 'Choose your table number.');

  const id = db.transaction(() => {
    if (type === 'dine-in' && !db.prepare('SELECT 1 FROM tables WHERE id = ?').get(table_id)) throw new HttpError(404, 'Table not found.');
    const lines = items.map((it) => {
      const qty = parseInt(it.qty, 10);
      const m = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(it.menu_item_id);
      if (!m || !m.available) throw new HttpError(409, 'One of the dishes is no longer on the menu.');
      if (!(qty >= 1 && qty <= 20)) throw new HttpError(400, 'Quantity must be between 1 and 20.');
      return { menu_item_id: m.id, name: m.name, qty, unit_price: m.price };
    });
    deduct(lines);                                   // inventory auto-update (throws 409 if short)
    const total = lines.reduce((s, l) => s + l.qty * l.unit_price, 0);
    const oid = db.prepare('INSERT INTO orders (type,table_id,customer_name,notes,total) VALUES (?,?,?,?,?)')
      .run(type, type === 'dine-in' ? table_id : null, customer_name.trim(), notes || null, total).lastInsertRowid;
    const ins = db.prepare('INSERT INTO order_items (order_id,menu_item_id,name,qty,unit_price) VALUES (?,?,?,?,?)');
    lines.forEach((l) => ins.run(oid, l.menu_item_id, l.name, l.qty, l.unit_price));
    if (type === 'dine-in') db.prepare(`UPDATE tables SET status='occupied' WHERE id = ?`).run(table_id);
    return oid;
  })();
  res.status(201).json(full(id));
}));

// Track one order (public, by id)
router.get('/:id', (req, res) => { const o = full(req.params.id); o ? res.json(o) : res.status(404).json({ error: 'Order not found.' }); });

// Staff list: ?scope=open|all&date=YYYY-MM-DD
router.get('/', staff, (req, res) => {
  const { scope = 'open', date } = req.query;
  let sql = 'SELECT id FROM orders', args = [];
  if (date) { sql += ` WHERE date(created_at,'localtime') = ?`; args.push(date); }
  else if (scope === 'open') sql += ` WHERE status NOT IN ('paid','cancelled')`;
  res.json(db.prepare(sql + ' ORDER BY id DESC LIMIT 200').all(...args).map((r) => full(r.id)));
});

// Move an order through its lifecycle; cancelling returns stock; paying/cancelling frees the table
router.patch('/:id/status', staff, wrap((req, res) => {
  const { status } = req.body || {};
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!o) throw new HttpError(404, 'Order not found.');
  if (!FLOW[o.status].includes(status)) throw new HttpError(409, `An order that is ${o.status} cannot become ${status}.`);
  db.transaction(() => {
    if (status === 'cancelled') restore(db.prepare('SELECT menu_item_id, qty FROM order_items WHERE order_id = ?').all(o.id));
    db.prepare(`UPDATE orders SET status = ?, paid_at = CASE WHEN ? = 'paid' THEN datetime('now') ELSE paid_at END WHERE id = ?`).run(status, status, o.id);
    if (status === 'paid' || status === 'cancelled') releaseTable(o.table_id);
  })();
  res.json(full(o.id));
}));

module.exports = router;
