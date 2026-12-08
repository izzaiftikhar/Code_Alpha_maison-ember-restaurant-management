
const db = require('../src/db');

// These are sample menu prices in PKR and estimated recipe quantities.
// Recipe quantities are per serving and use the units already in inventory.
// This script does not create ingredients or change stock levels.

const dishes = [
  // BREAKFAST (3)
  {
    name: 'Garden Vegetable Omelette',
    category: 'Breakfast',
    description: 'Fluffy eggs with tomatoes, mozzarella and fresh greens.',
    price: 950, prep: 12,
    recipe: [['Eggs', 2], ['Tomatoes', 0.06], ['Mozzarella', 0.04], ['Mixed greens', 0.02]]
  },
  {
    name: 'Creamy Cheese Scramble',
    category: 'Breakfast',
    description: 'Soft scrambled eggs finished with cream and mozzarella.',
    price: 1050, prep: 10,
    recipe: [['Eggs', 2], ['Cream', 0.04], ['Mozzarella', 0.04]]
  },
  {
    name: 'Lemon Cream Pancakes',
    category: 'Breakfast',
    description: 'A soft pancake stack with a light lemon cream topping.',
    price: 1350, prep: 15,
    recipe: [['Flour', 0.12], ['Eggs', 2], ['Cream', 0.04], ['Lemons', 1]]
  },

  // STARTERS (2)
  {
    name: 'Tomato Mozzarella Bites',
    category: 'Starters',
    description: 'Fresh tomato and mozzarella with a mixed greens garnish.',
    price: 1150, prep: 8,
    recipe: [['Tomatoes', 0.12], ['Mozzarella', 0.06], ['Mixed greens', 0.02]]
  },
  {
    name: 'Lemon Herb Chicken Bites',
    category: 'Starters',
    description: 'Tender chicken pieces with a bright lemon finish.',
    price: 1450, prep: 14,
    recipe: [['Chicken breast', 0.15], ['Lemons', 1], ['Tomatoes', 0.04]]
  },

  // SALADS (3)
  {
    name: 'Grilled Chicken Citrus Salad',
    category: 'Salads',
    description: 'Grilled chicken over mixed greens with fresh lemon.',
    price: 1750, prep: 15,
    recipe: [['Chicken breast', 0.14], ['Mixed greens', 0.07], ['Lemons', 1], ['Tomatoes', 0.05]]
  },
  {
    name: 'Mozzarella Garden Salad',
    category: 'Salads',
    description: 'Mozzarella, tomatoes and crisp mixed greens.',
    price: 1450, prep: 8,
    recipe: [['Mozzarella', 0.07], ['Tomatoes', 0.12], ['Mixed greens', 0.06], ['Lemons', 1]]
  },
  {
    name: 'Salmon Greens Salad',
    category: 'Salads',
    description: 'Seared salmon served over fresh mixed greens.',
    price: 2450, prep: 17,
    recipe: [['Salmon fillet', 0.14], ['Mixed greens', 0.07], ['Lemons', 1]]
  },

  // SOUPS (2)
  {
    name: 'Creamy Tomato Soup',
    category: 'Soups',
    description: 'A smooth tomato and cream soup.',
    price: 950, prep: 18,
    recipe: [['Tomatoes', 0.20], ['Cream', 0.08], ['Flour', 0.015]]
  },
  {
    name: 'Chicken Cream Soup',
    category: 'Soups',
    description: 'A creamy chicken soup with a delicate texture.',
    price: 1150, prep: 20,
    recipe: [['Chicken breast', 0.10], ['Cream', 0.08], ['Flour', 0.02], ['Eggs', 1]]
  },

  // CHICKEN (4)
  {
    name: 'Lemon Grilled Chicken',
    category: 'Chicken',
    description: 'Grilled chicken breast with a fresh lemon finish.',
    price: 2200, prep: 20,
    recipe: [['Chicken breast', 0.22], ['Lemons', 1], ['Mixed greens', 0.03]]
  },
  {
    name: 'Creamy Chicken Rice Bowl',
    category: 'Chicken',
    description: 'Chicken and rice with a smooth cream sauce.',
    price: 1950, prep: 18,
    recipe: [['Chicken breast', 0.17], ['Rice', 0.13], ['Cream', 0.05]]
  },
  {
    name: 'Tomato Chicken Skillet',
    category: 'Chicken',
    description: 'Chicken breast cooked with tomatoes and herbs.',
    price: 2050, prep: 19,
    recipe: [['Chicken breast', 0.20], ['Tomatoes', 0.12], ['Lemons', 1]]
  },
  {
    name: 'Chicken Mozzarella Bake',
    category: 'Chicken',
    description: 'Oven-finished chicken with tomato and melted mozzarella.',
    price: 2350, prep: 22,
    recipe: [['Chicken breast', 0.20], ['Mozzarella', 0.07], ['Tomatoes', 0.10]]
  },

  // BEEF (3)
  {
    name: 'Beef Tomato Skillet',
    category: 'Beef',
    description: 'Tender beef with a rich tomato-based preparation.',
    price: 2850, prep: 22,
    recipe: [['Beef tenderloin', 0.18], ['Tomatoes', 0.10], ['Lemons', 1]]
  },
  {
    name: 'Creamy Beef Pasta',
    category: 'Beef',
    description: 'Pasta with tender beef and a creamy sauce.',
    price: 2950, prep: 22,
    recipe: [['Beef tenderloin', 0.15], ['Pasta', 0.12], ['Cream', 0.06]]
  },
  {
    name: 'Grilled Beef Tenderloin Plate',
    category: 'Beef',
    description: 'Grilled tenderloin with fresh greens and lemon.',
    price: 4200, prep: 25,
    recipe: [['Beef tenderloin', 0.22], ['Mixed greens', 0.04], ['Lemons', 1]]
  },

  // SEAFOOD (2)
  {
    name: 'Lemon Butter Salmon Plate',
    category: 'Seafood',
    description: 'Seared salmon with a fresh lemon finish.',
    price: 3150, prep: 20,
    recipe: [['Salmon fillet', 0.20], ['Lemons', 1], ['Cream', 0.02]]
  },
  {
    name: 'Salmon Rice Bowl',
    category: 'Seafood',
    description: 'Salmon served with seasoned rice and fresh greens.',
    price: 2850, prep: 20,
    recipe: [['Salmon fillet', 0.17], ['Rice', 0.14], ['Mixed greens', 0.03], ['Lemons', 1]]
  },

  // PASTA & PIZZA (3)
  {
    name: 'Tomato Mozzarella Pasta',
    category: 'Pasta & Pizza',
    description: 'Pasta tossed with tomatoes and mozzarella.',
    price: 1850, prep: 16,
    recipe: [['Pasta', 0.13], ['Tomatoes', 0.13], ['Mozzarella', 0.06]]
  },
  {
    name: 'Chicken Cream Pasta',
    category: 'Pasta & Pizza',
    description: 'Pasta with chicken breast and a creamy sauce.',
    price: 2250, prep: 20,
    recipe: [['Pasta', 0.13], ['Chicken breast', 0.15], ['Cream', 0.07]]
  },
  {
    name: 'Beef Tomato Pasta',
    category: 'Pasta & Pizza',
    description: 'Pasta with tender beef and a tomato sauce.',
    price: 2650, prep: 21,
    recipe: [['Pasta', 0.13], ['Beef tenderloin', 0.13], ['Tomatoes', 0.12]]
  },

  // SIDES (2)
  {
    name: 'Lemon Steamed Rice',
    category: 'Sides',
    description: 'A simple rice side with a fresh lemon touch.',
    price: 450, prep: 12,
    recipe: [['Rice', 0.12], ['Lemons', 1]]
  },
  {
    name: 'Creamy Tomato Rice',
    category: 'Sides',
    description: 'Rice finished with tomato and a little cream.',
    price: 550, prep: 14,
    recipe: [['Rice', 0.12], ['Tomatoes', 0.08], ['Cream', 0.03]]
  },

  // DESSERTS (2)
  {
    name: 'Chocolate Cream Cup',
    category: 'Desserts',
    description: 'A chilled-style chocolate and cream dessert.',
    price: 950, prep: 12,
    recipe: [['Dark chocolate', 0.06], ['Cream', 0.08], ['Eggs', 1]]
  },
  {
    name: 'Chocolate Pancake Bites',
    category: 'Desserts',
    description: 'Mini pancakes with dark chocolate and cream.',
    price: 1100, prep: 15,
    recipe: [['Flour', 0.10], ['Eggs', 1], ['Dark chocolate', 0.04], ['Cream', 0.04]]
  },

  // DRINKS (2)
  {
    name: 'Sparkling Lemon Cooler',
    category: 'Drinks',
    description: 'A refreshing sparkling water and lemon drink.',
    price: 600, prep: 4,
    recipe: [['Sparkling water', 0.30], ['Lemons', 1]]
  },
  {
    name: 'Iced Cream Coffee',
    category: 'Drinks',
    description: 'Coffee with a smooth cream finish.',
    price: 550, prep: 5,
    recipe: [['Coffee beans', 0.018], ['Cream', 0.04]]
  }
];

const findIngredient = db.prepare(
  'SELECT id FROM inventory WHERE lower(name) = lower(?)'
);
const findDish = db.prepare(
  'SELECT id FROM menu_items WHERE lower(name) = lower(?)'
);
const insertDish = db.prepare(`
  INSERT INTO menu_items
    (name, description, category, price, image, prep_minutes, available)
  VALUES (?, ?, ?, ?, NULL, ?, 1)
`);
const insertRecipe = db.prepare(`
  INSERT INTO recipe_items (menu_item_id, inventory_id, qty)
  VALUES (?, ?, ?)
`);

const run = db.transaction(() => {
  let added = 0;
  let skipped = 0;

  for (const dish of dishes) {
    if (findDish.get(dish.name)) {
      console.log(`SKIPPED: ${dish.name} (already exists)`);
      skipped++;
      continue;
    }

    const resolvedRecipe = dish.recipe.map(([ingredientName, qty]) => {
      const ingredient = findIngredient.get(ingredientName);
      if (!ingredient) {
        throw new Error(
          `Missing inventory ingredient "${ingredientName}" for "${dish.name}". No dishes were added because the transaction was rolled back.`
        );
      }
      return { inventory_id: ingredient.id, qty };
    });

    const result = insertDish.run(
      dish.name,
      dish.description,
      dish.category,
      dish.price,
      dish.prep
    );

    for (const ingredient of resolvedRecipe) {
      insertRecipe.run(result.lastInsertRowid, ingredient.inventory_id, ingredient.qty);
    }

    console.log(`ADDED: ${dish.name}`);
    added++;
  }

  return { added, skipped };
});

try {
  console.log('Database:', db.name);
  const result = run();

  const total = db.prepare('SELECT COUNT(*) AS total FROM menu_items').get().total;

  console.log('\n------------------------------');
  console.log(`New dishes added: ${result.added}`);
  console.log(`Existing dishes skipped: ${result.skipped}`);
  console.log(`Total dishes in database: ${total}`);
  console.log('Inventory stock was not changed.');
  console.log('------------------------------');
} catch (error) {
  console.error('\nMenu import failed:', error.message);
  process.exitCode = 1;
} finally {
  db.close();
}
