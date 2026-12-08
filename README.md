# Maison Ember - Restaurant Management System

A restaurant management application built with **Node.js, Express.js, SQLite, and vanilla JavaScript**. It includes a customer-facing website, staff dashboard, REST API, order processing, table reservations, and inventory management.

## Features

- Customer menu with dish images, descriptions, prices, and availability
- Shopping cart with quantity controls
- Dine-in and takeaway orders
- Order status tracking and management
- Table management and reservation availability checks
- Reservation lookup and cancellation
- Staff dashboard and role-based access
- Inventory management and stock alerts
- Automatic ingredient deduction when orders are placed
- Stock restoration when orders are cancelled
- Daily sales reports and top-selling dishes

## Technology Stack

- Node.js
- Express.js
- SQLite with better-sqlite3
- HTML, CSS, and JavaScript
- JSON Web Tokens (JWT)
- bcryptjs

## Installation and Setup

### 1. Open the project directory

```powershell
cd Restaurant_Management_System
```

### 2. Install dependencies

```powershell
npm install
```

### 3. Initialize the database

```powershell
npm start
```

The application automatically creates the database, tables, initial inventory, demo users, and 12 original menu dishes.

After the server starts, stop it using `Ctrl + C`.

### 4. Add the additional menu dishes

```powershell
node scripts/add-menu-items.js
```

This script adds 28 additional dishes and their recipe ingredients. Existing dishes are skipped to prevent duplicates.

### 5. Assign menu images

```powershell
node scripts/assign-menu-images.js --apply
```

This script matches the additional menu dishes with their corresponding JPG images.

### 6. Start the application

```powershell
npm start
```

Open:

- Customer website: http://localhost:3000/
- Staff dashboard: http://localhost:3000/admin.html

A fresh database contains 40 menu dishes after completing the setup.

## Demo Login Credentials

**Manager**
- Email: `admin@maison.com`
- Password: `Admin@123`

**Floor Staff**
- Email: `staff@maison.com`
- Password: `Staff@123`

These are development/demo credentials. Change the default credentials and configure a strong `JWT_SECRET` before public deployment.

## API Endpoints

### Authentication

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Staff |

### Menu

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/menu` | Public |
| GET | `/api/menu/all` | Staff |
| POST | `/api/menu` | Manager |
| PUT | `/api/menu/:id` | Manager |
| DELETE | `/api/menu/:id` | Manager |

### Tables

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/tables` | Public |
| GET | `/api/tables/availability?date=&time=&party=` | Public |
| POST | `/api/tables` | Manager |
| PATCH | `/api/tables/:id` | Staff |
| DELETE | `/api/tables/:id` | Manager |

### Reservations

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/reservations` | Public |
| GET | `/api/reservations/lookup/:code` | Public |
| POST | `/api/reservations/cancel` | Public |
| GET | `/api/reservations` | Staff |
| PATCH | `/api/reservations/:id/status` | Staff |

### Orders

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/orders` | Public |
| GET | `/api/orders/:id` | Public |
| GET | `/api/orders?scope=open&date=` | Staff |
| PATCH | `/api/orders/:id/status` | Staff |

### Inventory

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/inventory` | Staff |
| POST | `/api/inventory` | Manager |
| PATCH | `/api/inventory/:id` | Staff |
| DELETE | `/api/inventory/:id` | Manager |

### Reports

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/reports/daily?date=YYYY-MM-DD` | Manager |
| GET | `/api/reports/stock-alerts` | Manager |

## Project Structure

```text
Restaurant_Management_System/
├── public/
│   ├── images/
│   │   └── menu/
│   ├── admin.html
│   ├── admin.js
│   ├── index.html
│   ├── menu-admin.js
│   ├── site.js
│   └── style.css
├── scripts/
│   ├── add-menu-items.js
│   └── assign-menu-images.js
├── src/
│   ├── routes/
│   ├── auth.js
│   ├── availability.js
│   ├── db.js
│   ├── seed.js
│   └── stock.js
├── .env.example
├── package.json
├── package-lock.json
└── server.js
```

## Environment Configuration

Copy `.env.example` to `.env` and configure:

```env
PORT=3000
JWT_SECRET=your-long-random-secret
```

Keep `.env` private. Never commit real credentials or secrets.

## Database and Deployment Notes

This project currently uses SQLite through `better-sqlite3`. The local database file is created automatically and is excluded from Git.

For production hosting, use a persistent database solution. A local SQLite file is not suitable for deployments where the application filesystem is temporary or shared across multiple instances.

## Future Database Migration

For PostgreSQL deployment, the database layer and SQL queries will need to be adapted, including placeholder syntax and SQLite-specific date functions.

---

**Project:** Maison Ember - Restaurant Management System
**Internship:** CodeAlpha Backend Development