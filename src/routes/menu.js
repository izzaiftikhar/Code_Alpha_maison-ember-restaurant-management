const router = require('express').Router();
const db = require('../db');
const { staff, adminOnly, wrap } = require('../auth');
const { servingsLeft, recipeOf } = require('../stock');

const withStock = (m) => { const left = servingsLeft(m.id); return { ...m, available: !!m.available, servings_left: left, in_stock: left > 0 }; };

// Public menu (with live stock status)
router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM menu_items WHERE available = 1 ORDER BY category, price').all();
  res.json(rows.map(withStock));
});
// Staff view: includes hidden items and recipes
router.get('/all', staff, (req, res) => {
  res.json(db.prepare('SELECT * FROM menu_items ORDER BY category, name').all().map((m) => ({ ...withStock(m), recipe: recipeOf(m.id) })));
});

const save = (id, b) => {
  const tx = db.transaction(() => {
    if (id) db.prepare('UPDATE menu_items SET name=?,description=?,category=?,price=?,image=?,prep_minutes=?,available=? WHERE id=?')
      .run(b.name, b.description || '', b.category, Number(b.price), b.image || null, Number(b.prep_minutes || 15), b.available === false ? 0 : 1, id);
    else id = db.prepare('INSERT INTO menu_items (name,description,category,price,image,prep_minutes,available) VALUES (?,?,?,?,?,?,?)')
      .run(b.name, b.description || '', b.category, Number(b.price), b.image || null, Number(b.prep_minutes || 15), b.available === false ? 0 : 1).lastInsertRowid;
    if (Array.isArray(b.recipe)) {
      db.prepare('DELETE FROM recipe_items WHERE menu_item_id = ?').run(id);
      const ins = db.prepare('INSERT INTO recipe_items (menu_item_id,inventory_id,qty) VALUES (?,?,?)');
      b.recipe.forEach((r) => ins.run(id, r.inventory_id, Number(r.qty)));
    }
    return id;
  });
  return tx();
};
const valid = (b) => b && b.name && b.category && Number(b.price) >= 0;

router.post('/', staff, adminOnly, wrap((req, res) => {
  if (!valid(req.body)) return res.status(400).json({ error: 'Name, category and a valid price are required.' });
  res.status(201).json(withStock(db.prepare('SELECT * FROM menu_items WHERE id = ?').get(save(null, req.body))));
}));
router.put('/:id', staff, adminOnly, wrap((req, res) => {
  const cur = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(req.params.id);
  if (!cur) return res.status(404).json({ error: 'Menu item not found.' });
  const b = { ...cur, available: !!cur.available, ...req.body };
  if (!valid(b)) return res.status(400).json({ error: 'Name, category and a valid price are required.' });
  save(cur.id, b); res.json(withStock(db.prepare('SELECT * FROM menu_items WHERE id = ?').get(cur.id)));
}));
router.delete('/:id', staff, adminOnly, (req, res) => {
  try { db.prepare('DELETE FROM menu_items WHERE id = ?').run(req.params.id); res.json({ ok: true }); }
  catch { res.status(409).json({ error: 'This dish has past orders. Hide it instead of deleting.' }); }
});
module.exports = router;
