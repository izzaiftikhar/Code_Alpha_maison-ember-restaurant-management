
 // Inventory auto-update logic shared by order placement and cancellation.
const db = require('./db');
const { HttpError } = require('./auth');

const recipeOf = (menuItemId) => db.prepare(`
  SELECT r.inventory_id, r.qty, i.name, i.stock, i.unit
  FROM recipe_items r
  JOIN inventory i ON i.id = r.inventory_id
  WHERE r.menu_item_id = ?
`).all(menuItemId);

// How many servings can be made from current stock
function servingsLeft(menuItemId) {
  const rec = recipeOf(menuItemId);

  if (!rec.length) return 999;

  return Math.max(
    0,
    Math.min(...rec.map((r) => Math.floor((r.stock + 1e-9) / r.qty)))
  );
}

// Deduct ingredients when an order is placed
function deduct(lines) {
  const need = new Map();

  for (const line of lines) {
    for (const ingredient of recipeOf(line.menu_item_id)) {
      const current = need.get(ingredient.inventory_id) || {
        qty: 0,
        name: ingredient.name,
        stock: ingredient.stock,
        dish: line.name
      };

      current.qty += ingredient.qty * line.qty;
      need.set(ingredient.inventory_id, current);
    }
  }

  // Check stock before making any deductions
  for (const ingredient of need.values()) {
    if (ingredient.qty > ingredient.stock + 1e-9) {
      throw new HttpError(
        409,
        `Sorry, we can't make ${ingredient.dish} in that quantity right now (not enough ${ingredient.name.toLowerCase()}).`
      );
    }
  }

  const update = db.prepare(`
    UPDATE inventory
    SET stock = ROUND(stock - ?, 3), updated_at = datetime('now')
    WHERE id = ?
  `);

  for (const [inventoryId, ingredient] of need) {
    update.run(ingredient.qty, inventoryId);
  }
}

// Restore ingredients when an order is cancelled
function restore(lines) {
  const update = db.prepare(`
    UPDATE inventory
    SET stock = ROUND(stock + ?, 3), updated_at = datetime('now')
    WHERE id = ?
  `);

  for (const line of lines) {
    for (const ingredient of recipeOf(line.menu_item_id)) {
      update.run(
        ingredient.qty * line.qty,
        ingredient.inventory_id
      );
    }
  }
}

module.exports = { servingsLeft, deduct, restore, recipeOf };