const express = require('express');
const path = require('path');
require('./src/db');
require('./src/seed');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/menu', require('./src/routes/menu'));
app.use('/api/tables', require('./src/routes/tables'));
app.use('/api/reservations', require('./src/routes/reservations'));
app.use('/api/orders', require('./src/routes/orders'));
app.use('/api/inventory', require('./src/routes/inventory'));
app.use('/api/reports', require('./src/routes/reports'));

app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Something went wrong on our side.' }); });

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Restaurant Management System running at http://localhost:${PORT}`));
