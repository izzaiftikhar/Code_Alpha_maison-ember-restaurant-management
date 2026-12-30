const router = require('express').Router();
const db = require('../db');
const { staff, adminOnly, HttpError, wrap } = require('../auth');
const TZ = process.env.RESTAURANT_TZ || 'Asia/Karachi';
const num = (v) => Number(v || 0);

router.post('/payments', staff, wrap(async (req, res) => {
  const { order_id, method, received, reference } = req.body || {};
  if (!['cash', 'card', 'scan'].includes(method)) throw new HttpError(400, 'Choose cash, card or scan.');
  const ref = String(reference || '').trim().slice(0, 40);
  if (method !== 'cash' && !ref) throw new HttpError(400, 'Enter the approval or transaction ID.');
  const out = await db.transaction(async (tx) => {
    const o = await tx.get('SELECT * FROM orders WHERE id = ? FOR UPDATE', [order_id]);
    if (!o) throw new HttpError(404, 'Order not found.');
    if (['paid', 'cancelled'].includes(o.status) || await tx.get('SELECT 1 FROM payments WHERE order_id = ?', [o.id]))
      throw new HttpError(409, 'This order is already paid or cancelled.');
    const got = method === 'cash' ? num(received) : o.total;
    if (!(got >= o.total)) throw new HttpError(400, 'Cash received is less than the total.');
    const p = await tx.get('INSERT INTO payments (order_id,method,amount,received,change_due,reference,cashier) VALUES (?,?,?,?,?,?,?) RETURNING *',
      [o.id, method, o.total, got, got - o.total, ref || null, req.user.name]);
    await tx.run('UPDATE orders SET paid_at = CURRENT_TIMESTAMP WHERE id = ?', [o.id]);
    if (o.status === 'served') {
      await tx.run(`UPDATE orders SET status = 'paid' WHERE id = ?`, [o.id]);
      if (o.table_id) await tx.run(`UPDATE tables SET status='free' WHERE id = ?
        AND NOT EXISTS (SELECT 1 FROM orders WHERE table_id = ? AND status NOT IN ('paid','cancelled'))
        AND NOT EXISTS (SELECT 1 FROM reservations WHERE table_id = ? AND status='seated')`, [o.table_id, o.table_id, o.table_id]);
    }
    return p;
  });
  res.status(201).json(out);
}));

router.get('/payments', staff, wrap(async (req, res) => {
  res.json(await db.all(`SELECT * FROM payments WHERE ((created_at AT TIME ZONE 'UTC') AT TIME ZONE '${TZ}')::date = ? ORDER BY id DESC`, [req.query.date]));
}));

router.get('/public-recipes', wrap(async (_req, res) => {
  const dishes = await db.all('SELECT id, name, category, prep_minutes, method, image FROM menu_items WHERE available ORDER BY category, name');
  const parts = await db.all('SELECT r.menu_item_id, i.name FROM recipe_items r JOIN inventory i ON i.id = r.inventory_id ORDER BY i.name');
  res.json(dishes.map((d) => ({ ...d, ingredients: parts.filter((p) => p.menu_item_id === d.id).map((p) => p.name) })));
}));

router.get('/recipes', staff, wrap(async (_req, res) => {
  const dishes = await db.all('SELECT id, name, category, prep_minutes, method FROM menu_items ORDER BY category, name');
  const parts = await db.all('SELECT r.menu_item_id, r.qty, i.name, i.unit FROM recipe_items r JOIN inventory i ON i.id = r.inventory_id ORDER BY i.name');
  res.json(dishes.map((d) => ({ ...d, ingredients: parts.filter((p) => p.menu_item_id === d.id) })));
}));
router.put('/recipes/:id', staff, adminOnly, wrap(async (req, res) => {
  await db.run('UPDATE menu_items SET method = ? WHERE id = ?', [String(req.body.method || '').slice(0, 3000), req.params.id]);
  res.json({ ok: true });
}));

const person = (b) => {
  const name = String(b.name || '').trim(), role = String(b.role || '').trim(), salary = Number(b.salary);
  if (!name || !role || !(salary >= 0)) throw new HttpError(400, 'Name, role and salary are required.');
  return [name.slice(0, 60), role.slice(0, 40), String(b.phone || '').slice(0, 20), salary, String(b.skills || '').slice(0, 200)];
};
router.get('/team', staff, adminOnly, wrap(async (req, res) => {
  res.json(await db.all(`SELECT s.*, p.net AS paid_net FROM staff_members s
    LEFT JOIN salary_payments p ON p.staff_id = s.id AND p.month = ? ORDER BY s.active DESC, s.name`, [req.query.month]));
}));
router.post('/team', staff, adminOnly, wrap(async (req, res) => {
  await db.run('INSERT INTO staff_members (name,role,phone,salary,skills) VALUES (?,?,?,?,?)', person(req.body));
  res.status(201).json({ ok: true });
}));
router.put('/team/:id', staff, adminOnly, wrap(async (req, res) => {
  await db.run('UPDATE staff_members SET name=?, role=?, phone=?, salary=?, skills=?, active=? WHERE id=?',
    [...person(req.body), req.body.active !== false, req.params.id]);
  res.json({ ok: true });
}));
router.post('/team/:id/salary', staff, adminOnly, wrap(async (req, res) => {
  const { month } = req.body, bonus = num(req.body.bonus), deduction = num(req.body.deduction);
  if (!/^\d{4}-\d{2}$/.test(month)) throw new HttpError(400, 'Choose a month.');
  const s = await db.get('SELECT * FROM staff_members WHERE id = ? AND active', [req.params.id]);
  if (!s) throw new HttpError(404, 'Active staff member not found.');
  const net = s.salary + bonus - deduction;
  if (!(bonus >= 0 && deduction >= 0 && net >= 0)) throw new HttpError(400, 'Check bonus and deduction.');
  const r = await db.run('INSERT INTO salary_payments (staff_id,month,base,bonus,deduction,net) VALUES (?,?,?,?,?,?) ON CONFLICT (staff_id,month) DO NOTHING',
    [s.id, month, s.salary, bonus, deduction, net]);
  if (!r.rowCount) throw new HttpError(409, 'Salary for this month is already recorded.');
  res.status(201).json({ net });
}));
module.exports = router;
