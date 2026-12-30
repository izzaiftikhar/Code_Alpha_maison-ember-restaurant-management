// Sample team (names and salaries are placeholders). Run once: npm run staff
const { pool, get, run } = require('../src/db');
const TEAM = [
  ['Ahmed Raza', 'Head Chef', 150000, 'Menu planning, grilling, kitchen leadership, food safety'],
  ['Sara Khan', 'Sous Chef', 100000, 'Sauces, quality checks, stock control'],
  ['Bilal Hussain', 'Junior Chef', 55000, 'Prep work, salads, knife skills'],
  ['Hina Malik', 'Pastry Chef', 80000, 'Desserts, baking, plating'],
  ['Usman Ali', 'Waiter', 40000, 'Guest service, table management'],
  ['Ayesha Noor', 'Cashier', 45000, 'POS, billing, cash handling'],
];
(async () => {
  if (await get('SELECT 1 FROM staff_members LIMIT 1')) return console.log('Staff already exist, nothing added.');
  for (const t of TEAM) await run('INSERT INTO staff_members (name,role,salary,skills) VALUES (?,?,?,?)', t);
  console.log('Sample staff added.');
})().catch((e) => console.error(e.message)).finally(() => pool.end());
