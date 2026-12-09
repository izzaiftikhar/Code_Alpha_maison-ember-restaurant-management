// Inventory auto-update logic shared by order placement and cancellation.
const db = require('./db');
const { HttpError } = require('./auth');

const recipeOf = (menuItemId, q = db) => q.all(`
  SELECT r.inventory_id, r.qty, i.name, i.stock, i.unit
  FROM recipe_items r
  JOIN inventory i ON i.id = r.inventory_id
  WHERE r.menu_item_id = ?
`, [menuItemId]);

// How many servings can be made from current stock
async function servingsLeft(menuItemId, q = db) {
  const rec = await recipeOf(menuItemId, q);
  if (!rec.length) return 999;
  return Math.max(0, Math.min(...rec.map((r) => Math.floor((r.stock + 1e-9) / r.qty))));
}

// Deduct ingredients when an order is placed (call inside a transaction: deduct(tx, lines))
async function deduct(tx, lines) {
  const need = new Map();
  for (const line of lines) {
    for (const ing of await recipeOf(line.menu_item_id, tx)) {
      const cur = need.get(ing.inventory_id) || { qty: 0, name: ing.name, stock: ing.stock, dish: line.name };
      cur.qty += ing.qty * line.qty;
      need.set(ing.inventory_id, cur);
    }
  }

  // Check stock before making any deductions
  for (const ing of need.values()) {
    if (ing.qty > ing.stock + 1e-9) {
      throw new HttpError(409, `Sorry, we can't make ${ing.dish} in that quantity right now (not enough ${ing.name.toLowerCase()}).`);
    }
  }

  for (const [inventoryId, ing] of need) {
    await tx.run(
      `UPDATE inventory SET stock = ROUND((stock - ?)::numeric, 3)::double precision, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [ing.qty, inventoryId]);
  }
}

// Restore ingredients when an order is cancelled (restore(tx, items))
async function restore(tx, lines) {
  for (const line of lines) {
    for (const ing of await recipeOf(line.menu_item_id, tx)) {
      await tx.run(
        `UPDATE inventory SET stock = ROUND((stock + ?)::numeric, 3)::double precision, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [ing.qty * line.qty, ing.inventory_id]);
    }
  }
}

module.exports = { servingsLeft, deduct, restore, recipeOf };