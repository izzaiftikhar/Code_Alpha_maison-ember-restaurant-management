# Maison Ember - Restaurant Management System

A full-stack restaurant management application built with **Node.js, Express.js, SQLite, and vanilla JavaScript**. It includes a customer-facing website, a staff dashboard, a REST API, order processing, table reservations, guest feedback, and inventory management.

## Features

### Customer website
- Hero section with the restaurant wordmark, call-to-action buttons, and opening hours
- About section with the restaurant story and dining-room photography
- Menu with dish images, descriptions, prices, category tabs, and availability
- Shopping cart with quantity controls, dine-in and takeaway orders
- Dedicated reservation section with live table availability, a confirmation code, and cancellation by code
- Guest feedback wall with glass-style review cards and a "Share your feedback" modal (star rating, name, message)
- Full-width footer with navigation and signature dishes

### Staff and operations
- Staff dashboard with role-based access (manager and floor staff)
- Order status tracking and management
- Table management and reservation availability checks
- Inventory management with stock alerts
- Automatic ingredient deduction when orders are placed
- Stock restoration when orders are cancelled
- Daily sales reports and top-selling dishes

## Technology Stack

- Node.js
- Express.js
- SQLite with better-sqlite3
- HTML, CSS, and JavaScript (no framework)
- JSON Web Tokens (JWT)
- bcryptjs
- Google Fonts: Cormorant Garamond, Jost, Cinzel, Pinyon Script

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

For development with automatic restarts on file changes:

```powershell
npm run dev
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

### Guest Feedback

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/feedback` | Public (returns the latest 3 reviews) |
| POST | `/api/feedback` | Public |

`POST /api/feedback` expects JSON with `name` (2-60 characters), `rating` (1-5), and `message` (10-500 characters). Invalid input returns a `400` response with a clear error message. Submitted reviews are shown on the homepage feedback wall, newest first.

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
├── .gitignore
├── package.json
├── package-lock.json
└── server.js
```

Files created when the app runs and kept out of Git: `restaurant.db` (the SQLite database) and `feedback.json` (guest reviews).

## Design Notes

- **Palette:** espresso brown, chestnut, candlelight amber, burgundy, and linen ivory, taken from the dining-room photography
- **Typography:** Cormorant Garamond for headings, Jost for body text, Pinyon Script and Cinzel for the hero wordmark
- **Layout:** full-width hero, split-screen reservation section, glass-style review cards, and a full-width footer
- **Accessibility:** visible keyboard focus, labelled form fields, a native `<dialog>` for the feedback modal, and reduced-motion support
- **Security:** guest feedback is rendered as plain text, so submitted content cannot inject HTML into the page

## Environment Configuration

Copy `.env.example` to `.env` and configure:

```env
PORT=3000
JWT_SECRET=your-long-random-secret
```

Keep `.env` private. Never commit real credentials or secrets.

## Database and Deployment Notes

This project currently uses SQLite through `better-sqlite3`. The local database file is created automatically and is excluded from Git. Guest feedback is stored in a local `feedback.json` file, which is also excluded from Git.

For production hosting, use a persistent database solution. A local SQLite file or JSON file is not suitable for deployments where the application filesystem is temporary or shared across multiple instances. On such platforms, move feedback into the database as well.

## Future Database Migration

For PostgreSQL deployment, the database layer and SQL queries will need to be adapted, including placeholder syntax and SQLite-specific date functions.

---

**Project:** Maison Ember - Restaurant Management System
**Internship:** CodeAlpha Backend Development

[![Architecture diagram of izzaiftikhar/code_alpha_maison-ember-restaurant-management](https://gitdiagram.com/izzaiftikhar/code_alpha_maison-ember-restaurant-management/diagram.png)](https://gitdiagram.com/izzaiftikhar/code_alpha_maison-ember-restaurant-management?utm_source=readme&utm_medium=picture)
