const bcrypt = require('bcryptjs');
const db = require('./db');
const U = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;

if (!db.prepare('SELECT 1 FROM users LIMIT 1').get()) {
  const u = db.prepare('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)');
  u.run('Manager', 'admin@maison.com', bcrypt.hashSync('Admin@123', 10), 'admin');
  u.run('Floor Staff', 'staff@maison.com', bcrypt.hashSync('Staff@123', 10), 'staff');
}

if (!db.prepare('SELECT 1 FROM inventory LIMIT 1').get()) {
  const inv = {}; const ii = db.prepare('INSERT INTO inventory (name,unit,stock,reorder_level) VALUES (?,?,?,?)');
  [['Beef tenderloin', 'kg', 12, 3], ['Salmon fillet', 'kg', 10, 3], ['Chicken breast', 'kg', 15, 4], ['Pasta', 'kg', 20, 5],
   ['Mozzarella', 'kg', 8, 2], ['Tomatoes', 'kg', 15, 4], ['Mixed greens', 'kg', 6, 2], ['Eggs', 'pcs', 120, 30],
   ['Flour', 'kg', 25, 5], ['Cream', 'L', 10, 3], ['Dark chocolate', 'kg', 5, 1], ['Coffee beans', 'kg', 6, 1.5],
   ['Rice', 'kg', 20, 5], ['Lemons', 'pcs', 60, 15], ['Sparkling water', 'L', 40, 10]]
    .forEach(([n, ...r]) => { inv[n] = ii.run(n, ...r).lastInsertRowid; });

  const mi = db.prepare('INSERT INTO menu_items (name,description,category,price,image,prep_minutes) VALUES (?,?,?,?,?,?)');
  const ri = db.prepare('INSERT INTO recipe_items (menu_item_id,inventory_id,qty) VALUES (?,?,?)');
  [
    ['Burrata & Heirloom Tomato', 'Creamy burrata, vine tomatoes, torn basil and aged balsamic.', 'Starters', 1450, 'photo-1546069901-ba9599a7e63c', 8, [['Mozzarella', .15], ['Tomatoes', .2], ['Mixed greens', .05]]],
    ['Garden Citrus Salad', 'Crisp greens, shaved fennel, lemon dressing and toasted seeds.', 'Starters', 1100, 'photo-1476224203421-9ac39bcb3327', 7, [['Mixed greens', .15], ['Lemons', 1], ['Tomatoes', .1]]],
    ['Brunch Egg Toast', 'Soft eggs on sourdough toast with herb butter.', 'Starters', 1250, 'photo-1482049016688-2d3e1b311543', 10, [['Eggs', 2], ['Flour', .08]]],
    ['Seared Salmon', 'Crisp-skinned salmon, lemon butter rice and greens.', 'Mains', 3200, 'photo-1519708227418-c8fd9a32b7a2', 18, [['Salmon fillet', .22], ['Rice', .1], ['Lemons', 1]]],
    ['Ember-Grilled Tenderloin', 'Charcoal-grilled beef tenderloin, pepper jus and garden greens.', 'Mains', 4800, 'photo-1544025162-d76694265947', 22, [['Beef tenderloin', .25], ['Mixed greens', .05]]],
    ['Truffle Cream Pasta', 'Fresh pasta in a truffle cream sauce with shaved mozzarella.', 'Mains', 2400, 'photo-1473093295043-cdd812d0e601', 15, [['Pasta', .12], ['Cream', .1], ['Mozzarella', .03]]],
    ['Herb Roast Chicken', 'Half chicken roasted with thyme, served on buttered rice.', 'Mains', 2600, 'photo-1504674900247-0877df9cc836', 25, [['Chicken breast', .3], ['Rice', .12]]],
    ['Wood-Fired Margherita', 'Slow-proofed dough, San Marzano tomato, fior di latte.', 'Mains', 1900, 'photo-1565299624946-b28f40a0ae38', 12, [['Flour', .25], ['Mozzarella', .12], ['Tomatoes', .1]]],
    ['Dark Chocolate Fondant', 'Warm molten centre, cream and cocoa crumb.', 'Desserts', 1300, 'photo-1551024601-bec78aea704b', 14, [['Dark chocolate', .08], ['Eggs', 2], ['Flour', .03], ['Cream', .03]]],
    ['Pancake Stack', 'Fluffy buttermilk pancakes with whipped cream.', 'Desserts', 1200, 'photo-1567620905732-2d1ec7ab7445', 12, [['Flour', .15], ['Eggs', 2], ['Cream', .05]]],
    ['Citrus Spritz', 'Fresh lemon, sparkling water and mint over ice.', 'Drinks', 700, 'photo-1514362545857-3bc16c4c7d1b', 4, [['Lemons', 1], ['Sparkling water', .25]]],
    ['Double Espresso', 'Single-origin beans, pulled to order.', 'Drinks', 400, 'photo-1510707577719-ae7c14805e3a', 3, [['Coffee beans', .018]]],
  ].forEach(([n, d, c, p, img, prep, rec]) => { const id = mi.run(n, d, c, p, U(img), prep).lastInsertRowid; rec.forEach(([k, q]) => ri.run(id, inv[k], q)); });
}

if (!db.prepare('SELECT 1 FROM tables LIMIT 1').get()) {
  const t = db.prepare('INSERT INTO tables (number,capacity) VALUES (?,?)');
  [2, 2, 2, 2, 4, 4, 4, 4, 6, 6, 8].forEach((cap, i) => t.run(i + 1, cap));
}
