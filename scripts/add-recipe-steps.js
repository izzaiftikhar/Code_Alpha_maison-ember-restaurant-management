// Loads real recipes: ingredients (g / ml / pcs per serving), method, and inventory. Run: npm run recipes
const { pool, transaction } = require('../src/db');
const R = `
Burrata & Heirloom Tomato|Burrata 125,Tomatoes 180,Basil 5,Olive oil 15,Balsamic vinegar 10|Slice tomatoes, salt and rest 10 minutes.;Place burrata in the centre.;Add basil, oil and balsamic.
Garden Citrus Salad|Mixed greens 80,Fennel 60,Oranges 1,Lemons 0.5,Olive oil 15,Mixed seeds 10|Shave fennel and segment the orange.;Whisk lemon, oil and salt.;Toss and top with toasted seeds.
Brunch Egg Toast|Eggs 2,Sourdough bread 2,Butter 15,Mixed herbs 3,Mixed greens 20,Avocado 0.5|Boil eggs 6 to 7 minutes, then cool.;Toast bread and spread herb butter.;Top with greens, avocado and eggs.
Lemon Herb Chicken Bites|Chicken breast 150,Lemons 0.5,Garlic 6,Olive oil 10,Mixed herbs 3|Cube chicken and marinate 20 minutes.;Sear 6 to 8 minutes to 74°C.;Finish with lemon juice.
Seared Salmon|Salmon fillet 200,Rice 90,Butter 20,Lemons 0.5,Olive oil 10,Mixed greens 40|Cook rice and fold in butter and lemon.;Dry the salmon and season.;Sear skin side 4 minutes, flip 3 minutes.;Serve with rice and greens.
Ember-Grilled Tenderloin|Beef tenderloin 220,Butter 20,Beef stock 100,Black pepper 4,Cream 20,Mixed greens 40,Olive oil 10|Oil and season the beef.;Grill over charcoal 4 minutes a side and rest 8 minutes.;Toast crushed pepper in butter, add stock and reduce; stir in cream.;Serve with jus and greens.
Truffle Cream Pasta|Pasta 120,Cream 100,Mushrooms 80,Truffle oil 5,Parmesan 20|Boil pasta al dente.;Sauté mushrooms, add cream and reduce.;Toss with parmesan and truffle oil.
Herb Roast Chicken|Half chicken 1,Thyme 5,Butter 30,Garlic 10,Rice 100|Rub chicken with thyme, garlic, butter and salt.;Roast at 200°C for 45 minutes to 74°C.;Rest 10 minutes.;Cook rice, stir in butter and pan juices.
Wood-Fired Margherita|Flour 180,Yeast 3,Tomatoes 120,Mozzarella 100,Basil 5,Olive oil 10|Knead dough and prove until doubled.;Stretch, add sauce and mozzarella.;Bake very hot until blistered, add basil.
Dark Chocolate Fondant|Dark chocolate 70,Butter 50,Eggs 2,Sugar 35,Flour 20,Cocoa powder 5,Cream 40|Butter moulds and dust with cocoa.;Melt chocolate and butter.;Whisk eggs and sugar, fold in chocolate and flour.;Bake at 200°C for 11 minutes; serve with cream.
Pancake Stack|Flour 100,Eggs 1,Buttermilk 150,Baking powder 5,Sugar 20,Butter 15,Cream 60|Whisk dry and wet ingredients and rest 10 minutes.;Cook in butter 2 minutes a side.;Whip cream to soft peaks.;Stack and top with cream.
Citrus Spritz|Lemons 1,Sugar syrup 20,Mint 4,Sparkling water 220|Muddle mint gently with syrup.;Add lemon juice and ice.;Top with sparkling water.
Double Espresso|Coffee beans 18|Grind fine and tamp level.;Extract 36 ml in 25 to 30 seconds.;Serve at once.
Iced Cream Coffee|Coffee beans 18,Milk 120,Cream 40,Sugar syrup 15|Pull a double shot and cool.;Pour over ice with milk and syrup.;Float the cream.
Sparkling Lemon Cooler|Lemons 1,Sugar syrup 25,Cucumber 40,Mint 4,Sparkling water 220|Muddle mint and cucumber.;Add lemon juice, syrup and ice.;Top with sparkling water.
Beef Tomato Pasta|Pasta 120,Beef tenderloin 130,Tomatoes 150,Onion 50,Garlic 6,Olive oil 10|Boil pasta until al dente.;Sear beef strips and set aside.;Cook onion, garlic and tomatoes 15 minutes.;Return beef and toss with pasta.
Beef Tomato Skillet|Beef tenderloin 180,Tomatoes 150,Onion 60,Garlic 8,Bell pepper 60,Olive oil 15|Sear beef strips and set aside.;Cook vegetables, simmer 10 minutes.;Return beef and season.
Creamy Beef Pasta|Pasta 120,Beef tenderloin 130,Cream 90,Onion 40,Parmesan 15|Sear beef and onion.;Add cream and reduce.;Toss with pasta and parmesan.
Beef Stroganoff|Beef tenderloin 180,Mushrooms 100,Onion 60,Garlic 6,Sour cream 80,Mustard 8,Butter 40,Potatoes 200,Milk 40|Boil potatoes and mash with milk and half the butter.;Sear beef strips 1 minute a side and set aside.;Cook onion, garlic and mushrooms in the rest of the butter.;Stir in mustard and sour cream, return beef and warm without boiling.
Grilled Beef Tenderloin Plate|Beef tenderloin 220,Mixed greens 70,Lemons 0.5,Olive oil 15|Season and oil the beef.;Grill 4 minutes a side for medium.;Rest 8 minutes and slice.;Serve with lemon-dressed greens.
Chicken Cream Pasta|Pasta 120,Chicken breast 140,Cream 90,Garlic 6,Parmesan 15|Sear chicken until cooked.;Add garlic and cream, reduce.;Toss with pasta and parmesan.
Chicken Cream Soup|Chicken breast 90,Butter 15,Flour 15,Chicken stock 250,Cream 50,Onion 40|Sweat onion in butter, add flour.;Add stock and chicken, simmer 20 minutes.;Shred chicken and stir in cream.
Chicken Mozzarella Bake|Chicken breast 200,Tomatoes 120,Mozzarella 70,Garlic 5,Basil 4|Sear the chicken.;Cover with garlic tomato sauce and cheese.;Bake at 200°C for 18 minutes.
Lemon Grilled Chicken|Chicken breast 220,Lemons 1,Garlic 6,Olive oil 15,Mixed herbs 4|Marinate 30 minutes.;Grill 6 to 7 minutes a side to 74°C.;Rest 5 minutes.
Creamy Chicken Rice Bowl|Rice 100,Chicken breast 140,Cream 70,Garlic 5,Onion 40|Cook the rice.;Sear chicken, add onion, garlic and cream.;Spoon over rice.
Tomato Chicken Skillet|Chicken breast 180,Tomatoes 150,Onion 50,Garlic 8,Olive oil 15,Mixed herbs 4|Season and brown the chicken.;Soften onion and garlic.;Add tomatoes and herbs.;Simmer chicken 15 minutes to 74°C.
Chocolate Cream Cup|Dark chocolate 60,Cream 100,Sugar 10|Melt chocolate and cool slightly.;Whip cream with sugar to soft peaks.;Fold together and chill 1 hour.
Chocolate Pancake Bites|Flour 80,Cocoa powder 12,Eggs 1,Milk 100,Sugar 20,Baking powder 3,Butter 10,Dark chocolate 25,Cream 30|Whisk the batter.;Cook small spoonfuls in butter 1 to 2 minutes a side.;Melt chocolate into warm cream.;Pour over the bites.
Lemon Cream Pancakes|Flour 100,Eggs 1,Milk 130,Sugar 20,Lemons 1,Cream 50|Whisk batter with lemon zest.;Cook on a buttered pan.;Top with lemon whipped cream.
Creamy Cheese Scramble|Eggs 3,Cream 30,Butter 10,Mozzarella 40,Sourdough bread 1|Beat eggs with cream.;Stir slowly in butter over low heat.;Fold in mozzarella while still soft; serve with toast.
Garden Vegetable Omelette|Eggs 3,Tomatoes 60,Mozzarella 40,Mixed greens 25,Butter 10|Beat eggs with salt.;Soften tomatoes in butter.;Pour in eggs and cook 2 minutes.;Add mozzarella, fold and serve with greens.
Creamy Tomato Rice|Rice 100,Tomatoes 150,Cream 50,Onion 40,Garlic 5|Fry onion and garlic.;Add rice, tomatoes and water; cover 15 minutes.;Stir in cream.
Creamy Tomato Soup|Tomatoes 300,Onion 50,Garlic 5,Cream 50,Butter 10|Soften onion and garlic in butter.;Simmer tomatoes 20 minutes and blend.;Add cream and season.
Grilled Chicken Citrus Salad|Chicken breast 140,Mixed greens 80,Oranges 1,Lemons 0.5,Olive oil 15|Grill and slice the chicken.;Toss greens and orange with lemon dressing.;Top with chicken.
Lemon Butter Salmon Plate|Salmon fillet 200,Butter 25,Lemons 1,Garlic 5,Green beans 80,Potatoes 150|Sear salmon 4 minutes, flip 3 minutes.;Make lemon garlic butter in the pan.;Serve with potatoes and beans.
Lemon Steamed Rice|Rice 100,Lemons 0.5,Butter 10|Rinse and soak rice 20 minutes.;Steam covered until tender.;Fold in butter and lemon.
Mozzarella Garden Salad|Mixed greens 80,Mozzarella 80,Tomatoes 80,Cucumber 60,Olive oil 15|Chop the vegetables.;Add torn mozzarella.;Dress with oil and salt.
Salmon Greens Salad|Salmon fillet 130,Mixed greens 90,Cucumber 50,Lemons 0.5,Olive oil 15|Sear and flake salmon.;Toss greens with lemon dressing.;Top with salmon.
Salmon Rice Bowl|Salmon fillet 150,Rice 100,Mixed greens 50,Soy sauce 15,Vinegar 8,Sugar 5,Cooking oil 10|Cook rice and season with vinegar and sugar.;Sear salmon 3 to 4 minutes a side.;Put greens and salmon on rice.;Drizzle with soy sauce.
Tomato Mozzarella Bites|Tomatoes 120,Mozzarella 80,Basil 4,Olive oil 10|Cut into bite pieces.;Skewer tomato, basil and mozzarella.;Drizzle with oil and season.
Tomato Mozzarella Pasta|Pasta 120,Tomatoes 150,Mozzarella 70,Garlic 6,Basil 4,Olive oil 10|Boil the pasta.;Simmer tomatoes with garlic and oil.;Toss and add mozzarella and basil.
Eggs Benedict|Eggs 4,English muffins 1,Smoked chicken 80,Butter 70,Lemons 0.25,Potatoes 150,Cooking oil 20,Vinegar 10|Grate potatoes, squeeze dry, fry as hash browns 4 minutes a side.;Hollandaise: whisk 2 yolks with lemon over gentle heat, slowly add melted butter.;Poach 2 eggs in simmering water with vinegar for 3 minutes.;Layer toasted muffin, chicken, eggs and sauce.
Slow-Braised Beef Short Ribs|Beef short ribs 350,Onion 80,Carrots 60,Celery 40,Garlic 10,Tomato paste 20,Beef stock 300,Potatoes 200,Butter 30,Milk 40,Flour 10|Season and flour the ribs, sear all sides and set aside.;Soften vegetables, stir in garlic and tomato paste.;Add stock and ribs, cover and braise at 160°C for 3 hours.;Mash boiled potatoes with butter and milk; reduce the pan juices into gravy.
Classic Caesar Salad|Romaine lettuce 150,Mayonnaise 40,Parmesan 25,Garlic 5,Lemons 0.25,Anchovies 8,Mustard 4,Sourdough bread 1,Olive oil 10,Black pepper 1|Toss bread cubes with oil and garlic; bake at 190°C for 8 minutes.;Blend mayonnaise, anchovies, mustard, lemon and half the Parmesan.;Toss chilled lettuce with dressing.;Top with croutons, Parmesan and pepper.
Classic Fish & Chips|Fish fillet 200,Flour 80,Baking powder 3,Sparkling water 120,Potatoes 250,Cooking oil 80,Mayonnaise 40,Capers 8,Gherkins 15,Parsley 4,Lemons 0.5|Cut chips, soak 20 minutes, dry and fry at 150°C until soft.;Whisk flour, baking powder and cold sparkling water into batter.;Dip dried fish and fry at 180°C for 5 to 6 minutes.;Fry chips again at 180°C until golden.;Mix mayonnaise, capers, gherkins and parsley; serve with lemon.
Creamy Garlic Shrimp Pasta|Shrimp 150,Linguine 120,Cream 100,Garlic 10,Parmesan 25,Butter 15,Olive oil 10,Parsley 5|Boil linguine until al dente, keeping some water.;Sear shrimp 1 to 2 minutes a side and remove.;Cook garlic in butter, add cream and simmer 3 minutes.;Add Parmesan, linguine and shrimp, loosen with pasta water.;Finish with parsley.
Garlic Butter Mashed Potatoes|Potatoes 250,Butter 30,Garlic 10,Cream 40,Olive oil 5|Roast oiled garlic at 190°C for 25 minutes.;Boil potatoes in salted water 20 minutes.;Mash with garlic, butter and warm cream.
Herb-Roasted Vegetables|Potatoes 80,Carrots 70,Bell pepper 60,Zucchini 70,Onion 40,Olive oil 20,Mixed herbs 4,Black pepper 1|Heat oven to 200°C and cut vegetables evenly.;Toss with oil, herbs and pepper.;Roast potatoes and carrots 15 minutes.;Add the rest and roast 20 minutes more.
French Onion Soup|Onion 300,Butter 20,Olive oil 10,Garlic 5,Vegetable stock 300,Thyme 2,Flour 8,Sourdough bread 1,Gruyere cheese 40|Cook sliced onions in butter and oil on low heat 40 minutes until deep brown.;Stir in garlic and flour for 1 minute.;Add stock and thyme, simmer 20 minutes.;Top with toast and cheese and grill until bubbling.
Creamy Mushroom Soup|Mushrooms 200,Onion 50,Garlic 6,Butter 15,Flour 10,Vegetable stock 250,Cream 60,Thyme 2,Black pepper 1|Soften onion and garlic in butter.;Add mushrooms and thyme; cook until browned.;Stir in flour, then stock, and simmer 15 minutes.;Blend, add cream and season.
`.trim().split('\n').map((l) => l.split('|'));
const LITRES = ['Cream', 'Milk', 'Olive oil', 'Sparkling water', 'Chicken stock', 'Balsamic vinegar', 'Truffle oil', 'Sugar syrup', 'Soy sauce', 'Cooking oil', 'Vinegar', 'Beef stock', 'Vegetable stock', 'Buttermilk'];
const PIECES = ['Eggs', 'Lemons', 'Oranges', 'Avocado', 'Sourdough bread', 'English muffins', 'Half chicken'];
(async () => {
  await transaction(async (tx) => {
    const inv = new Map((await tx.all('SELECT id, name, unit FROM inventory')).map((i) => [i.name.toLowerCase(), i]));
    for (const [dish, list, steps] of R) {
      const m = await tx.get('SELECT id, category FROM menu_items WHERE name = ?', [dish]);
      if (!m) continue;
      await tx.run('UPDATE menu_items SET method = ? WHERE id = ?', [steps.split(';').map((s, i) => `${i + 1}. ${s}`).join('\n'), m.id]);
      await tx.run('DELETE FROM recipe_items WHERE menu_item_id = ?', [m.id]);
      const parts = list.split(',');
      // every savoury dish is seasoned
      if (!['Desserts', 'Drinks'].includes(m.category) && !dish.includes('Pancake')) {
        parts.push('Salt 3');
        if (!parts.some((p) => p.startsWith('Black pepper'))) parts.push('Black pepper 1');
      }
      for (const part of parts) {
        const [, name, qty] = part.match(/^(.*) ([\d.]+)$/);
        let i = inv.get(name.toLowerCase());
        if (!i) {
          const unit = PIECES.includes(name) ? 'pcs' : LITRES.includes(name) ? 'L' : 'kg';
          i = await tx.get('INSERT INTO inventory (name,unit,stock,reorder_level) VALUES (?,?,?,?) RETURNING id, unit', [name, unit, unit === 'pcs' ? 100 : 10, unit === 'pcs' ? 20 : 2]);
          inv.set(name.toLowerCase(), i);
        }
        const per = ['kg', 'l'].includes(i.unit.toLowerCase()) ? 1000 : 1;
        await tx.run('INSERT INTO recipe_items (menu_item_id,inventory_id,qty) VALUES (?,?,?)', [m.id, i.id, Number(qty) / per]);
      }
      console.log('Recipe loaded: ' + dish);
    }
  });
  const left = await pool.query("SELECT name FROM menu_items WHERE COALESCE(method,'') = ''");
  if (left.rows.length) console.log('No recipe yet: ' + left.rows.map((r) => r.name).join(', '));
})().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => pool.end());
