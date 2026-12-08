const router = require('express').Router();
const db = require('../db');
const { staff, adminOnly } = require('../auth');

const shape = (i) => ({ ...i, low: i.stock <= i.reorder_level, out: i.stock <= 0 });

router.get('/', staff, (req, res) => res.json(db.prepare('SELECT * FROM inventory ORDER BY name').all().map(shape)));

router.post('/', staff, adminOnly, (req, res) => {
  const { name, unit, stock = 0, reorder_level = 0 } = req.body || {};
  if (!name || !unit || stock < 0) return res.status(400).json({ error: 'Name, unit and a valid stock level are required.' });
  try { res.status(201).json(shape(db.prepare('SELECT * FROM inventory WHERE id = ?').get(db.prepare('INSERT INTO inventory (name,unit,stock,reorder_level) VALUES (?,?,?,?)').run(name, unit, stock, reorder_level).lastInsertRowid))); }
  catch { res.status(409).json({ error: 'That ingredient already exists.' }); }
});

// Update: { restock: 5 } adds stock, { stock: 12 } sets a counted value, { reorder_level: 3 }
router.patch('/:id', staff, (req, res) => {
  const i = db.prepare('SELECT * FROM inventory WHERE id = ?').get(req.params.id);
  if (!i) return res.status(404).json({ error: 'Ingredient not found.' });
  const { restock, stock, reorder_level } = req.body || {};
  let next = i.stock;
  if (restock !== undefined) { if (!(Number(restock) > 0)) return res.status(400).json({ error: 'Restock amount must be above zero.' }); next = i.stock + Number(restock); }
  if (stock !== undefined) { if (!(Number(stock) >= 0)) return res.status(400).json({ error: 'Stock cannot be negative.' }); next = Number(stock); }
  db.prepare(`UPDATE inventory SET stock = ?, reorder_level = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(Math.round(next * 1000) / 1000, reorder_level !== undefined ? Number(reorder_level) : i.reorder_level, i.id);
  res.json(shape(db.prepare('SELECT * FROM inventory WHERE id = ?').get(i.id)));
});
router.delete('/:id', staff, adminOnly, (req, res) => { db.prepare('DELETE FROM inventory WHERE id = ?').run(req.params.id); res.json({ ok: true }); });
module.exports = router;
