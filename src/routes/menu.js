const router = require('express').Router();
const db = require('../db');
const { staff, adminOnly, wrap } = require('../auth');

// One query for all recipes (instead of one per dish), so lists load quickly
async function withStockAll(dishes) {
  const parts = await db.all('SELECT r.menu_item_id, r.inventory_id, r.qty, i.name, i.stock, i.unit FROM recipe_items r JOIN inventory i ON i.id = r.inventory_id');
  return dishes.map((m) => {
    const recipe = parts.filter((p) => p.menu_item_id === m.id);
    const left = recipe.length ? Math.max(0, Math.min(...recipe.map((r) => Math.floor((r.stock + 1e-9) / r.qty)))) : 999;
    return { ...m, available: !!m.available, servings_left: left, in_stock: left > 0, recipe };
  });
}
const withStock = async (m) => (await withStockAll([m]))[0];

router.get('/', wrap(async (req, res) => {
  const list = await withStockAll(await db.all('SELECT * FROM menu_items WHERE available = TRUE ORDER BY category, price'));
  res.json(list.map(({ recipe, ...m }) => m));
}));

router.get('/all', staff, wrap(async (req, res) => {
  res.json(await withStockAll(await db.all('SELECT * FROM menu_items ORDER BY category, name')));
}));

const save = (id, b) => db.transaction(async (tx) => {
  const avail = b.available !== false;
  if (id) {
    await tx.run('UPDATE menu_items SET name=?,description=?,category=?,price=?,image=?,prep_minutes=?,available=? WHERE id=?',
      [b.name, b.description || '', b.category, Number(b.price), b.image || null, Number(b.prep_minutes || 15), avail, id]);
  } else {
    id = (await tx.get('INSERT INTO menu_items (name,description,category,price,image,prep_minutes,available) VALUES (?,?,?,?,?,?,?) RETURNING id',
      [b.name, b.description || '', b.category, Number(b.price), b.image || null, Number(b.prep_minutes || 15), avail])).id;
  }
  if (Array.isArray(b.recipe)) {
    await tx.run('DELETE FROM recipe_items WHERE menu_item_id = ?', [id]);
    for (const r of b.recipe) await tx.run('INSERT INTO recipe_items (menu_item_id,inventory_id,qty) VALUES (?,?,?)', [id, r.inventory_id, Number(r.qty)]);
  }
  return id;
});
const valid = (b) => b && b.name && b.category && Number(b.price) >= 0;

router.post('/', staff, adminOnly, wrap(async (req, res) => {
  if (!valid(req.body)) return res.status(400).json({ error: 'Name, category and a valid price are required.' });
  const id = await save(null, req.body);
  res.status(201).json(await withStock(await db.get('SELECT * FROM menu_items WHERE id = ?', [id])));
}));
router.put('/:id', staff, adminOnly, wrap(async (req, res) => {
  const cur = await db.get('SELECT * FROM menu_items WHERE id = ?', [req.params.id]);
  if (!cur) return res.status(404).json({ error: 'Menu item not found.' });
  const b = { ...cur, available: !!cur.available, ...req.body };
  if (!valid(b)) return res.status(400).json({ error: 'Name, category and a valid price are required.' });
  await save(cur.id, b);
  res.json(await withStock(await db.get('SELECT * FROM menu_items WHERE id = ?', [cur.id])));
}));
router.delete('/:id', staff, adminOnly, wrap(async (req, res) => {
  try { await db.run('DELETE FROM menu_items WHERE id = ?', [req.params.id]); res.json({ ok: true }); }
  catch (e) {
    if (e.code === '23503') return res.status(409).json({ error: 'This dish has past orders. Hide it instead of deleting.' });
    throw e;
  }
}));
module.exports = router;