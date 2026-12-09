const router = require('express').Router();
const db = require('../db');
const { staff, adminOnly, wrap } = require('../auth');

const shape = (i) => ({ ...i, low: i.stock <= i.reorder_level, out: i.stock <= 0 });

router.get('/', staff, wrap(async (req, res) => res.json((await db.all('SELECT * FROM inventory ORDER BY name')).map(shape))));

router.post('/', staff, adminOnly, wrap(async (req, res) => {
  const { name, unit, stock = 0, reorder_level = 0 } = req.body || {};
  if (!name || !unit || stock < 0) return res.status(400).json({ error: 'Name, unit and a valid stock level are required.' });
  try {
    const row = await db.get('INSERT INTO inventory (name,unit,stock,reorder_level) VALUES (?,?,?,?) RETURNING *', [name, unit, stock, reorder_level]);
    res.status(201).json(shape(row));
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'That ingredient already exists.' });
    throw e;
  }
}));

// { restock: 5 } adds stock, { stock: 12 } sets a counted value, { reorder_level: 3 }
router.patch('/:id', staff, wrap(async (req, res) => {
  const i = await db.get('SELECT * FROM inventory WHERE id = ?', [req.params.id]);
  if (!i) return res.status(404).json({ error: 'Ingredient not found.' });
  const { restock, stock, reorder_level } = req.body || {};
  let next = i.stock;
  if (restock !== undefined) { if (!(Number(restock) > 0)) return res.status(400).json({ error: 'Restock amount must be above zero.' }); next = i.stock + Number(restock); }
  if (stock !== undefined) { if (!(Number(stock) >= 0)) return res.status(400).json({ error: 'Stock cannot be negative.' }); next = Number(stock); }
  const row = await db.get('UPDATE inventory SET stock = ?, reorder_level = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? RETURNING *',
    [Math.round(next * 1000) / 1000, reorder_level !== undefined ? Number(reorder_level) : i.reorder_level, i.id]);
  res.json(shape(row));
}));
router.delete('/:id', staff, adminOnly, wrap(async (req, res) => { await db.run('DELETE FROM inventory WHERE id = ?', [req.params.id]); res.json({ ok: true }); }));
module.exports = router;