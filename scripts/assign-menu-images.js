const fs = require('fs');
const path = require('path');
const db = require('../src/db');

const imageFolder = path.join(__dirname, '..', 'public', 'images', 'menu');
const applyChanges = process.argv.includes('--apply');

function normalize(value) {
  return value.trim().toLowerCase();
}

const dishes = db.prepare(
  'SELECT id, name, image FROM menu_items ORDER BY id'
).all();

const files = fs.readdirSync(imageFolder)
  .filter(file => /\.jpg$/i.test(file));

const dishByName = new Map(
  dishes.map(dish => [normalize(dish.name), dish])
);

const matches = [];
const unmatched = [];

for (const file of files) {
  const dishName = path.parse(file).name;
  const dish = dishByName.get(normalize(dishName));

  if (dish) {
    matches.push({
      id: dish.id,
      name: dish.name,
      file,
      image: `/images/menu/${encodeURIComponent(file)}`
    });
  } else {
    unmatched.push(file);
  }
}

console.log('\nIMAGE MATCHING PREVIEW');
console.log('======================');

for (const match of matches) {
  console.log(
    `[MATCH] ID ${match.id}: ${match.name} -> ${match.file}`
  );
}

console.log('\nSUMMARY');
console.log('=======');
console.log(`JPG files found: ${files.length}`);
console.log(`Matching dishes: ${matches.length}`);
console.log(`Unmatched images: ${unmatched.length}`);

if (unmatched.length) {
  console.log('\nUnmatched files:', unmatched);
}

if (!applyChanges) {
  console.log('\nDRY RUN: No database changes were made.');
  console.log('Review the matches, then run with --apply.');
  db.close();
  process.exit(0);
}

if (matches.length !== 28 || unmatched.length !== 0) {
  console.error('\nStopped: expected exactly 28 matching images.');
  db.close();
  process.exit(1);
}

const update = db.prepare(
  'UPDATE menu_items SET image = ? WHERE id = ?'
);

const transaction = db.transaction(() => {
  for (const match of matches) {
    update.run(match.image, match.id);
  }
});

try {
  transaction();
  console.log(`\nSUCCESS: Updated ${matches.length} dish images.`);
  console.log('Prices, recipes and inventory were not changed.');
} catch (error) {
  console.error('\nUpdate failed:', error.message);
  process.exitCode = 1;
} finally {
  db.close();
}
