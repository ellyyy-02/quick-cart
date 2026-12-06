# QuickCart — E-Commerce System (MySQL + MongoDB Atlas)

**Course:** 06680 – Information Management (DBSYS32 – Database Systems 1)  
**Group Name:** QuickCart  
**Scenario:** E-Commerce System  
**Members & Roles:**
- **Francis Elly U. Damos** — Project Lead & Relational Database Designer (MySQL)
- **Andrew Jomuad** — Backend Developer & API Architect
- **Earl Abella** — Frontend Developer (React)
- **Brielle Pasaje** — NoSQL Database Specialist (MongoDB Atlas)
- **John Paul Tayao** — QA Tester & Documentation Lead

---

## Repository Structure

```text
quick-cart/
├── docs/
│   ├── QuickCart_M1_Proposal.pdf
│   ├── QuickCart_M2_DataModel.pdf
│   ├── QuickCart_M3_Tests.pdf
│   ├── QuickCart_M4_Evidence.pdf
│   ├── QuickCart_M5_Walkthrough.pdf
│   └── QuickCart_Final_Documentation.pdf
├── database/
│   └── QuickCart_M3_Database.sql       # Final MySQL 8.0 build script (10 tables, 3 functions, 3 triggers, 3 procedures)
├── nosql/
│   └── QuickCart_M4_Queries.js         # MongoDB Atlas seed & CRUD/query script (product_reviews)
├── app/
│   ├── server/                         # Node.js + Express REST API (mysql2 + mongodb + dotenv)
│   └── client/                         # React + Vite + Tailwind CSS (7 core screens)
├── .gitignore                          # Excludes .env, credentials, and node_modules
└── README.md
```

---

## Final MySQL Database Script

The complete, top-to-bottom executable MySQL 8.0 script is located at:

- **[`/database/QuickCart_M3_Database.sql`](database/QuickCart_M3_Database.sql)**

It creates database `quickcart_db` with:
- **10 normalized 3NF tables:** `users`, `addresses`, `categories`, `products`, `product_images`, `cart_items`, `vouchers`, `orders`, `order_items`, `transactions` (10–18 realistic seed rows per table)
- **3 Stored Functions:** `fn_calculate_voucher_discount`, `fn_calculate_shipping_fee`, `fn_get_customer_total_spent`
- **3 Triggers (BEFORE & AFTER):** `trg_before_order_item_insert` (blocks overselling & archived items via `SIGNAL`), `trg_after_order_item_insert` (auto-deducts product stock), `trg_before_voucher_update` (enforces voucher usage cap & valid dates via `SIGNAL`)
- **3 Stored Procedures (IN & OUT params):** `sp_place_order`, `sp_cancel_order`, `sp_update_order_status`

---

## Which Screen Uses Which Database

| # | Screen Name | Route | Database(s) Used | Tables / Collection & Database Logic |
|---|---|---|---|---|
| **1** | **Storefront & Product Catalog** | `/` | **MySQL 8.0** | Reads `products`, `categories`, `product_images`; writes to `cart_items` (`UNIQUE(user_id, product_id)` — BR-3). |
| **2** | **Product Detail & Customer Reviews** | `/products/:id` | **MySQL 8.0 + MongoDB Atlas** | Reads product & stock from MySQL `products`/`product_images`; checks verified buyer status in MySQL `orders`/`order_items`; **reads & writes** customer reviews (with embedded `images[]`, `tags[]`, and `adminReply{}`) in MongoDB Atlas `quickcart_nosql.product_reviews`. |
| **3** | **Authentication & Customer Account** | `/account` | **MySQL 8.0** | Reads/writes `users` (BR-1), `addresses` (`uq_addresses_one_default` — BR-2), `orders`, `order_items`, `transactions`; computes spend via `fn_get_customer_total_spent()`; cancels orders via **`CALL sp_cancel_order(...)`** (BR-7). |
| **4** | **Shopping Cart & Checkout** | `/cart` | **MySQL 8.0** | Reads/writes `cart_items` (BR-3); previews totals via **`fn_calculate_shipping_fee()`** & **`fn_calculate_voucher_discount()`**; places orders via **`CALL sp_place_order(...)`**, firing **`trg_before_order_item_insert`** (BR-4 stock guard) & **`trg_after_order_item_insert`** (stock deduction). |
| **5** | **Admin Dashboard & Sales Reports** | `/admin` | **MySQL 8.0 + MongoDB Atlas** | Aggregates revenue, status counts, restock alerts, and top customers (**`fn_get_customer_total_spent()`**) from MySQL; queries total, unreplied, and low-rated review counts live from MongoDB Atlas `product_reviews`. |
| **6** | **Admin Products, Categories & Inventory** | `/admin/catalog` | **MySQL 8.0** | Full CRUD & stock adjustments on `products`, `categories`, and `product_images`; enforces non-negative stock/price (`CHECK` — BR-4) and `ON DELETE RESTRICT` referential protection (BR-8). |
| **7** | **Admin Orders, Vouchers & Review Moderation** | `/admin/operations` | **MySQL 8.0 + MongoDB Atlas** | Updates order/payment statuses via **`CALL sp_update_order_status(...)`** (BR-5 & BR-7) and manages `vouchers` (BR-6) in MySQL; filters, embeds `adminReply{}` (`updateOne`), and deletes (`deleteOne`) reviews in MongoDB Atlas `product_reviews`. |

---

## Setup and Run Instructions

### Prerequisites
- **Node.js 18+** (tested on Node.js v22)
- **MySQL Server 8.0+** (and MySQL Workbench)
- **MongoDB Atlas** Free Tier (M0) cluster

### Step 1: Load the MySQL Database
1. Open **MySQL Workbench** (or `mysql` CLI) and connect to your local MySQL 8.0 server.
2. Execute `/database/QuickCart_M3_Database.sql` from top to bottom.
3. Verify database `quickcart_db` is created with all 10 tables, 3 functions, 3 triggers, and 3 stored procedures.

### Step 2: Load the MongoDB Atlas Collection
1. Create a free-tier M0 cluster on **MongoDB Atlas** (e.g., `QuickCartCluster`) and allow your IP under **Network Access**.
2. Connect using **MongoDB Compass** (`>_MONGOSH`) or `mongosh` CLI and run `/nosql/QuickCart_M4_Queries.js` to populate `quickcart_nosql.product_reviews`.

### Step 3: Configure Environment Variables (Security)
> **Security:** Never commit `.env` files, database passwords, or live connection strings to GitHub. `.env` is excluded via `.gitignore`.

1. Copy `/app/server/.env.example` to `/app/server/.env`:
   ```powershell
   Copy-Item app/server/.env.example app/server/.env
   ```
2. Open `app/server/.env` locally and set your real `MYSQL_PASSWORD`, `MONGODB_URI`, and `JWT_SECRET`.

### Step 4: Install Dependencies & Run the Application
Open two terminals:

**Terminal 1 — Backend API (`http://localhost:4000`):**
```powershell
cd app/server
npm install
npm run dev
```
Verify both databases connect by visiting `http://localhost:4000/api/health`.

**Terminal 2 — React Frontend (`http://localhost:5173`):**
```powershell
cd app/client
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser.  
*(Demo accounts from M3 seed data use password `password123`, e.g., Customer `maria_santos` or Admin `admin_andrew`, or use the 1-click Demo Login buttons on `/account`.)*

---

## Changes after feedback

- **Milestone 1 → Milestone 2:** Refined the relational model into strictly 10 tables in 3NF (decomposing an initial draft with 2NF partial and 3NF transitive dependencies) and designated `product_reviews` for MongoDB Atlas to avoid multi-table joins and sparse nullable columns for optional photos, tags, and admin replies.
- **Milestone 2 → Milestone 3:** Updated `product_images.product_id` foreign key action to `ON DELETE RESTRICT` to satisfy MySQL 8.0's requirement for columns referenced in stored generated columns (`default_product_slot`), and implemented a cursor inside `sp_place_order` so `trg_after_order_item_insert` deducts `products.stock_quantity` cleanly without triggering MySQL Error 1442.
- **Milestone 3 → Milestone 4:** Verified all MongoDB Atlas CRUD operations (`insertMany`, `find` with comparison/logical operators, `sort`, `skip`/`limit` pagination, `updateOne`/`updateMany`, and `deleteOne`) on `QuickCartCluster` (`quickcart_nosql.product_reviews`) with all credentials masked.
- **Milestone 4 → Milestone 5:** Integrated all 7 screens in `/app` reading/writing to both MySQL 8.0 (via `sp_place_order`, `sp_cancel_order`, `sp_update_order_status`, `fn_calculate_shipping_fee`, `fn_calculate_voucher_discount`, `fn_get_customer_total_spent`, and stock triggers) and MongoDB Atlas (`product_reviews`), removed all hardcoded database credentials from tracked config files, and enforced `.env` isolation via `.gitignore`.
