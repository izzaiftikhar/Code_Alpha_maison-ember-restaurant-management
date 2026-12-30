const router = require('express').Router();
const db = require('../db');
const { staff, HttpError, wrap } = require('../auth');
const { deduct, restore } = require('../stock');

const TZ = process.env.RESTAURANT_TZ || 'Asia/Karachi';
const FLOW = { pending: ['preparing', 'cancelled'], preparing: ['ready', 'cancelled'], ready: ['served', 'cancelled'], served: ['cancelled'], paid: [], cancelled: [] };
const SELECT_ORDER = `SELECT o.*, t.number AS table_number, p.method AS pay_method FROM orders o LEFT JOIN payments p ON p.order_id = o.id LEFT JOIN tables t ON t.id = o.table_id`;

// attaches items to a list of orders using ONE extra query
const attachItems = async (orders, q = db) => {
  if (!orders.length) return orders;
  const items = await q.all('SELECT order_id, menu_item_id, name, qty, unit_price FROM order_items WHERE order_id = ANY(?) ORDER BY id', [orders.map((o) => o.id)]);
  const by = {};
  items.forEach(({ order_id, ...rest }) => (by[order_id] ||= []).push(rest));
  orders.forEach((o) => { o.items = by[o.id] || []; });
  return orders;
};
const full = async (id, q = db) => {
  const o = await q.get(`${SELECT_ORDER} WHERE o.id = ?`, [id]);
  return o ? (await attachItems([o], q))[0] : o;
};
const releaseTable = async (tableId, q) => {
  if (!tableId) return;
  const open = await q.get(`SELECT 1 FROM orders WHERE table_id = ? AND status NOT IN ('paid','cancelled')`, [tableId]);
  const seated = await q.get(`SELECT 1 FROM reservations WHERE table_id = ? AND status = 'seated'`, [tableId]);
  if (!open && !seated) await q.run(`UPDATE tables SET status='free' WHERE id = ?`, [tableId]);
};

router.post('/', wrap(async (req, res) => {
  const { type = 'dine-in', table_id, customer_name, notes, items, pay_choice, pay_ref } = req.body || {};
  if (pay_choice && !['cash', 'card', 'scan'].includes(pay_choice)) throw new HttpError(400, 'Choose cash, card or scan.');
  if (!['dine-in', 'takeaway'].includes(type)) throw new HttpError(400, 'Order type must be dine-in or takeaway.');
  if (!customer_name || !customer_name.trim()) throw new HttpError(400, 'Enter a name for the order.');
  if (!Array.isArray(items) || !items.length) throw new HttpError(400, 'Add at least one dish to your order.');
  if (type === 'dine-in' && !table_id) throw new HttpError(400, 'Choose your table number.');

  const id = await db.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock(42)');
    if (type === 'dine-in' && !(await tx.get('SELECT 1 FROM tables WHERE id = ?', [table_id]))) throw new HttpError(404, 'Table not found.');
    const lines = [];
    for (const it of items) {
      const qty = parseInt(it.qty, 10);
      const m = await tx.get('SELECT * FROM menu_items WHERE id = ?', [it.menu_item_id]);
      if (!m || !m.available) throw new HttpError(409, 'One of the dishes is no longer on the menu.');
      if (!(qty >= 1 && qty <= 20)) throw new HttpError(400, 'Quantity must be between 1 and 20.');
      lines.push({ menu_item_id: m.id, name: m.name, qty, unit_price: m.price });
    }
    await deduct(tx, lines);                               // inventory auto-update (throws 409 if short)
    const total = lines.reduce((s, l) => s + l.qty * l.unit_price, 0);
    const oid = (await tx.get('INSERT INTO orders (type,table_id,customer_name,notes,total) VALUES (?,?,?,?,?) RETURNING id',
      [type, type === 'dine-in' ? table_id : null, customer_name.trim(), notes || null, total])).id;
    for (const l of lines) await tx.run('INSERT INTO order_items (order_id,menu_item_id,name,qty,unit_price) VALUES (?,?,?,?,?)', [oid, l.menu_item_id, l.name, l.qty, l.unit_price]);
    if (type === 'dine-in') await tx.run(`UPDATE tables SET status='occupied' WHERE id = ?`, [table_id]);
    await tx.run('UPDATE orders SET pay_choice = ?, pay_ref = ? WHERE id = ?', [pay_choice || null, String(pay_ref || '').trim().slice(0, 40) || null, oid]);
    return oid;
  });
  res.status(201).json(await full(id));
}));

router.get('/:id', wrap(async (req, res) => {
  const o = await full(req.params.id);
  if (o) delete o.pay_ref;
  o ? res.json(o) : res.status(404).json({ error: 'Order not found.' });
}));

// ?scope=open|all&date=YYYY-MM-DD
router.get('/', staff, wrap(async (req, res) => {
  const { scope = 'open', date } = req.query;
  let sql = SELECT_ORDER; const args = [];
  if (date) { sql += ` WHERE ((o.created_at AT TIME ZONE 'UTC') AT TIME ZONE '${TZ}')::date = ?`; args.push(date); }
  else if (scope === 'open') sql += ` WHERE o.status NOT IN ('paid','cancelled')`;
  res.json(await attachItems(await db.all(sql + ' ORDER BY o.id DESC LIMIT 200', args)));
}));

router.patch('/:id/status', staff, wrap(async (req, res) => {
  const { status } = req.body || {};
  const o = await db.get('SELECT * FROM orders WHERE id = ?', [req.params.id]);
  if (!o) throw new HttpError(404, 'Order not found.');
  if (!FLOW[o.status].includes(status)) throw new HttpError(409, `An order that is ${o.status} cannot become ${status}.`);
  if (status === 'cancelled' && await db.get('SELECT 1 FROM payments WHERE order_id = ?', [o.id])) throw new HttpError(409, 'A paid order cannot be cancelled.');
  const next = status === 'served' && await db.get('SELECT 1 FROM payments WHERE order_id = ?', [o.id]) ? 'paid' : status;
  await db.transaction(async (tx) => {
    if (status === 'cancelled') await restore(tx, await tx.all('SELECT menu_item_id, qty FROM order_items WHERE order_id = ?', [o.id]));
    await tx.run('UPDATE orders SET status = ?, paid_at = COALESCE(?, paid_at) WHERE id = ?',
      [next, null, o.id]);
    if (next === 'paid' || next === 'cancelled') await releaseTable(o.table_id, tx);
  });
  res.json(await full(o.id));
}));

module.exports = router;