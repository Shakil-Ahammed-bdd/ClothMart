# ClothMart 🛍️

> **Retail & Wholesale Clothing E-commerce Platform** – Bangladesh  
> React 19 · Vite · Tailwind CSS · Node.js · Express · PostgreSQL · Prisma · JWT

---

## 📋 1. Project Overview

ClothMart is a full-stack clothing marketplace that unifies retail and wholesale purchasing in one platform, targeted at the Bangladesh market.

### Entity Relationship Diagram

![ClothMart Entity Relationship Diagram](./ClothMart_ERD.jpg)

### Problem Statement
Small and medium clothing businesses in Bangladesh lack a unified digital platform that serves both individual retail buyers and wholesale buyers (traders, resellers) with appropriate pricing, quantity rules, and approval workflows.

### Proposed Solution
ClothMart provides:
- A **public storefront** for retail customers to browse and buy clothing.
- A **wholesale portal** where verified business buyers get special pricing and place bulk orders.
- An **admin dashboard** to manage the entire operation end-to-end.

---

## ✨ 2. Features

| Feature | Retail | Wholesale | Admin |
|---------|--------|-----------|-------|
| Browse products | ✅ | ✅ | ✅ |
| Search & filter | ✅ | ✅ | ✅ |
| Retail pricing | ✅ | ❌ | ✅ |
| Wholesale pricing | ❌ | ✅ (approved) | ✅ |
| MOQ enforcement | ❌ | ✅ | — |
| Shopping cart | ✅ | ✅ | — |
| Place orders | ✅ | ✅ | — |
| Order history | ✅ | ✅ | — |
| Wholesale application | ❌ | ✅ | — |
| Approve applications | — | — | ✅ |
| Manage products | — | — | ✅ |
| Manage categories | — | — | ✅ |
| Manage inventory | — | — | ✅ |
| Update order status | — | — | ✅ |
| View dashboard stats | — | — | ✅ |

---

## 👥 3. User Roles & Permissions

### CUSTOMER (Retail)
- Register and log in with email & password.
- Browse products at retail prices.
- Add items to cart, select size and color.
- Place orders via Cash on Delivery.
- View and track order history.
- Manage profile and addresses.

### WHOLESALE_CUSTOMER
- Register as a regular customer first.
- Submit a wholesale application with business details.
- After admin approval: access wholesale prices, place bulk orders, follow MOQ rules.
- Track wholesale application status.
- View wholesale order history.

### ADMIN
- Secure admin-only login.
- Full product, category, variant, and inventory management.
- Review and approve / reject wholesale applications.
- Manage all customer accounts.
- View and update all retail and wholesale orders.
- Access dashboard statistics and sales reports.

---

## 🏗️ 4. Technology Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19, Vite, JavaScript (ES6+) |
| **Styling** | Tailwind CSS 3 |
| **Routing** | React Router DOM v7 |
| **HTTP Client** | Axios |
| **Icons** | Lucide React |
| **Backend** | Node.js, Express.js |
| **Database** | PostgreSQL 15 |
| **ORM** | Prisma 5 |
| **Auth** | JWT (jsonwebtoken), bcryptjs |
| **Validation** | express-validator |
| **Image Storage** | Cloudinary in production; local disk fallback in development |
| **Dev Tools** | Nodemon, Morgan, Vite DevServer Proxy |

---

## 📁 5. Project Structure

```
clothmart/
│
├── frontend/                        # React + Vite (port 5173)
│   ├── public/
│   └── src/
│       ├── assets/                  # Static images, icons
│       ├── components/
│       │   ├── common/              # Button, Input, Modal, Loader, Alert, Badge
│       │   ├── product/             # ProductCard, ProductGrid, ProductFilter
│       │   ├── cart/                # CartItem, CartSummary
│       │   ├── order/               # OrderCard, OrderTimeline
│       │   └── dashboard/           # StatCard, DashboardHeader, Sidebar
│       ├── layouts/
│       │   ├── PublicLayout.jsx     # Public pages (Navbar + Footer)
│       │   ├── AdminLayout.jsx      # Admin dashboard shell
│       │   ├── CustomerLayout.jsx   # Retail customer dashboard shell
│       │   └── WholesaleLayout.jsx  # Wholesale customer dashboard shell
│       ├── pages/
│       │   ├── public/              # Home, Shop, ProductDetail, About, Contact
│       │   └── auth/                # Login, Register
│       ├── features/
│       │   ├── admin/
│       │   │   ├── pages/           # Dashboard, Products, Categories, Orders…
│       │   │   └── components/      # Admin-specific components
│       │   ├── customer/
│       │   │   ├── pages/           # Dashboard, Profile, Cart, Orders…
│       │   │   └── components/
│       │   └── wholesale/
│       │       ├── pages/           # Dashboard, Application, BulkCart, Orders…
│       │       └── components/
│       ├── hooks/                   # useLocalStorage, useDebounce, usePagination…
│       ├── context/
│       │   ├── AuthContext.jsx      # Authentication state + login/logout
│       │   └── CartContext.jsx      # Shopping cart state
│       ├── services/
│       │   └── api.js               # Axios instance with auth interceptors
│       ├── routes/
│       │   └── index.jsx            # Centralised route declarations
│       ├── utils/
│       │   └── formatters.js        # formatPrice, formatDate, truncate…
│       ├── App.jsx
│       ├── main.jsx
│       └── index.css                # Tailwind directives + reusable @layer classes
│
├── backend/                         # Express + Prisma (port 5000)
│   └── src/
│       ├── config/
│       │   └── prismaClient.js      # Singleton Prisma client
│       ├── controllers/             # auth, product, category, cart, order, wholesale, admin
│       ├── services/                # Business logic (separated from controllers)
│       ├── routes/                  # auth, product, category, cart, order, wholesale, admin
│       ├── middlewares/
│       │   ├── errorMiddleware.js   # 404 + global error handler
│       │   ├── authMiddleware.js    # JWT verification (Phase 2)
│       │   └── roleMiddleware.js    # RBAC guards (Phase 2)
│       ├── validators/              # express-validator schemas per resource
│       ├── utils/
│       │   └── apiResponse.js       # sendSuccess() / sendError()
│       ├── app.js                   # Express setup: CORS, body-parser, routes
│       └── server.js                # Entry point: start HTTP server
│   ├── prisma/
│   │   ├── schema.prisma            # Full DB schema (Phase 1)
│   │   └── seed.js                  # Seed data (Phase 1)
│   ├── .env                         # Local environment variables (not committed)
│   └── .env.example                 # Template
│
├── .gitignore
├── .env.example                     # Combined root example
└── README.md
```

---

## 🗄️ 6. Database Schema

> Full Prisma schema added in **Phase 1**.

**Models planned:**

| Model | Key Fields |
|-------|-----------|
| `User` | id, name, email, password, role, phone, createdAt |
| `WholesaleApplication` | id, userId, businessName, businessType, status |
| `Category` | id, name, slug, description, image |
| `Product` | id, name, description, categoryId, retailPrice, wholesalePrice, moq, status |
| `ProductImage` | id, productId, url, isPrimary |
| `ProductVariant` | id, productId, size, color, stock, sku |
| `Cart` | id, userId |
| `CartItem` | id, cartId, variantId, quantity |
| `Order` | id, userId, status, totalAmount, shippingAddress, paymentMethod, statusHistory |
| `OrderItem` | id, orderId, variantId, quantity, unitPrice, subtotal, productName, sku, size, color |
| `OrderStatusHistory` | id, orderId, status, notes, changedById, createdAt |
| `InventoryAdjustment` | id, variantId, previousStock, changedQuantity, newStock, reason, adminId, createdAt |
| `Address` | id, userId, street, city, state, postalCode, isDefault |

---

## 🔌 7. API Endpoints

> Full API documented in **Phase 2** onwards.

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/health` | — | Server health check |
| `POST` | `/api/auth/register` | — | Register new user |
| `POST` | `/api/auth/login` | — | Login, receive JWT |
| `GET` | `/api/auth/me` | JWT | Get current user |
| `GET` | `/api/products` | — | List products (paginated) |
| `GET` | `/api/products/:id` | — | Product detail |
| `POST` | `/api/products` | ADMIN | Create product |
| `PUT` | `/api/products/:id` | ADMIN | Update product |
| `DELETE` | `/api/products/:id` | ADMIN | Delete product |
| `GET` | `/api/categories` | — | List categories |
| `GET` | `/api/cart` | JWT | Get user's cart |
| `POST` | `/api/cart/items` | JWT | Add item to cart |
| `PATCH` | `/api/cart/items/:id` | JWT | Update cart item qty |
| `DELETE` | `/api/cart/items/:id` | JWT | Remove cart item |
| `POST` | `/api/orders` | JWT | Place retail or wholesale order with server-calculated price snapshots |
| `GET` | `/api/orders/my-orders` | JWT | Get user's own orders with pagination and status |
| `GET` | `/api/orders/my-orders/:id` | JWT | Get user's single order details (strictly scoped, 403 for others) |
| `POST` | `/api/wholesale/apply` | JWT | Submit wholesale application |
| `GET` | `/api/wholesale/status` | JWT | Check application status |
| `GET` | `/api/wholesale/my-application` | JWT | Get current user's full application record |
| `POST` | `/api/wholesale/apply` | JWT (CUSTOMER) | Submit or resubmit wholesale application |
| `GET` | `/api/admin/dashboard-stats` | ADMIN | Real-time platform KPI metrics and sales overview |
| `GET` | `/api/admin/products` | ADMIN | List products with variant stock and status filters |
| `POST` | `/api/admin/products` | ADMIN | Create new product with variants, MOQ, prices |
| `PUT` | `/api/admin/products/:id` | ADMIN | Update product details, prices, and status |
| `DELETE` | `/api/admin/products/:id` | ADMIN | Delete product and variants |
| `GET` | `/api/admin/categories` | ADMIN | List categories with product counts and order |
| `POST` | `/api/admin/categories` | ADMIN | Create product category |
| `PUT` | `/api/admin/categories/:id` | ADMIN | Update category properties |
| `DELETE` | `/api/admin/categories/:id` | ADMIN | Safe delete category (blocks if products assigned) |
| `GET` | `/api/admin/customers` | ADMIN | List retail customers with orders count |
| `PATCH` | `/api/admin/customers/:id/status` | ADMIN | Activate or deactivate customer account |
| `GET` | `/api/admin/wholesale-customers` | ADMIN | Directory of approved wholesale merchants |
| `GET` | `/api/admin/wholesale-applications` | ADMIN | List B2B wholesale applications |
| `PATCH` | `/api/admin/wholesale-applications/:id/approve` | ADMIN | Approve application & promote role to WHOLESALE_CUSTOMER |
| `PATCH` | `/api/admin/wholesale-applications/:id/reject` | ADMIN | Reject application with recorded reason |
| `GET` | `/api/admin/admins` | ADMIN | List administrators with creator audit trail |
| `POST` | `/api/admin/admins` | ADMIN | Create new administrator account with bcrypt hash |
| `PATCH` | `/api/admin/admins/:id/status` | ADMIN | Activate / deactivate admin (self-deactivation blocked) |
| `GET` | `/api/admin/orders` | ADMIN | List all orders with filters (Retail/Wholesale, status, deliveryStatus, awaitingDispatch, date range, search, pagination) |
| `GET` | `/api/admin/orders/:id` | ADMIN | Full order details with stored price snapshots and statusHistory |
| `PATCH` | `/api/admin/orders/:id/status` | ADMIN | Advance order status workflow (enforces transitions & cancellation stock restoration) |
| `PATCH` | `/api/admin/orders/:id/delivery` | ADMIN | Update delivery tracking status (`PENDING` → `CONFIRMED` → `PROCESSING` → `READY_FOR_DISPATCH` → `SHIPPED` → `OUT_FOR_DELIVERY` → `DELIVERED` / `DELIVERY_FAILED` / `RETURNED` / `CANCELLED`), courier partner, tracking number & notes |
| `GET` | `/api/admin/inventory` | ADMIN | Variant-level warehouse inventory with low-stock alerts |
| `POST` | `/api/admin/inventory/adjust` | ADMIN | Adjust variant stock with mandatory reason and admin audit |
| `GET` | `/api/admin/inventory/history` | ADMIN | Audit trail of inventory adjustments |
| `GET` | `/api/admin/analytics/overview` | ADMIN | Business Intelligence overview with Asia/Dhaka GMT+6 date ranges |
| `GET` | `/api/admin/analytics/export/:reportType` | ADMIN | Export sanitized accounting-ready CSV report (sales, orders, products, customers, inventory) |
| `GET` | `/api/admin/settings` | ADMIN | Get platform store information settings |
| `PUT` | `/api/admin/settings` | ADMIN | Update platform store configuration |
| `PATCH` | `/api/admin/wholesale-customers/:id/revoke` | ADMIN | Revoke approved wholesale access (reverts role to `CUSTOMER`, marks application `REJECTED`, blocks active sessions) |
| `GET` | `/api/notifications` | JWT | Get user's in-app notifications (`?unreadOnly=true` for active unread bell list; full history by default) |
| `PATCH` | `/api/notifications/:id/read` | JWT | Mark a single owned notification as read |
| `PATCH` | `/api/notifications/read-all` | JWT | Acknowledge all unread notifications (used by auto-clear on bell open while preserving DB history) |
| `POST` | `/api/admin/uploads/signatures` | ADMIN | Create short-lived signed Cloudinary upload parameters; image bytes upload from browser directly to Cloudinary |
| `POST` | `/api/admin/uploads/products` | ADMIN | Server-side multipart fallback for JPG/JPEG/PNG/WebP product images (max 5 MB; Cloudinary folder `clothmart/products`) |
| `POST` | `/api/admin/uploads/categories` | ADMIN | Server-side multipart fallback for JPG/JPEG/PNG/WebP category images (max 5 MB; Cloudinary folder `clothmart/categories`) |
| `POST` | `/api/admin/uploads/banners` | ADMIN | Server-side multipart fallback for JPG/JPEG/PNG/WebP banner images (max 5 MB; Cloudinary folder `clothmart/banners`) |
| `GET` | `/api/reservations` | Optional JWT / `x-cart-session` | Get active & expired temporary stock reservations for user or guest session |
| `POST` | `/api/reservations` | Optional JWT / `x-cart-session` | Reserve variant stock atomically (`mode: 'add' \| 'set'`) |
| `PATCH` | `/api/reservations/:variantId` | Optional JWT / `x-cart-session` | Update reserved quantity for a variant |
| `DELETE` | `/api/reservations/:variantId` | Optional JWT / `x-cart-session` | Release a variant reservation |
| `POST` | `/api/reservations/merge` | JWT | Safely merge guest cart reservations into authenticated user on login |

---

## 🔐 8. Authentication & Authorization

- Passwords hashed with **bcrypt** (salt rounds: 12).
- JWT issued on login with configurable expiry (`JWT_EXPIRES_IN`).
- Token sent as `Authorization: Bearer <token>` header.
- Server verifies token on every protected endpoint.
- Role checked server-side – **wholesale prices are NEVER sent to unapproved users**.
- Frontend `ProtectedRoute`, `GuestOrRetailRoute`, `WholesaleApplicantRoute`, and `PublicAuthRoute` enforce strict role-based storefront access:
  - **Guest:** Retail Storefront (`/`, `/shop/retail`) only; checkout requires login.
  - **Retail Customer (`CUSTOMER`):** Retail Storefront, Retail Cart, Retail Checkout, and own Orders only. Blocked from `/shop/wholesale`, `/wholesale/*`, and `/admin/*`.
  - **Pending / Rejected Wholesale Applicant:** Redirected to `/wholesale/application-status` until approved by Admin.
  - **Approved Wholesale Customer (`WHOLESALE_CUSTOMER`):** Wholesale Customer Store (`/shop/wholesale`), Wholesale Bulk Cart, Wholesale Checkout, and own Orders only. Blocked from Retail Storefront and Admin Portal.
  - **Admin (`ADMIN`):** Default landing on `/admin/dashboard`, with **"Visit Retail Storefront"** and **"Visit Wholesale Portal"** preview buttons and **"Back to Admin Dashboard"** return navigation while retaining Admin privileges.
- **Smart Notification System (Auto-Clear on Click):**
  - Clicking the notification bell opens the active unread notifications list, marks displayed notifications as read in PostgreSQL (`PATCH /api/notifications/read-all`), and immediately clears the unread badge without deleting historical DB records.
  - Clicking an individual notification marks it as read, removes it from the active panel, and navigates to its linked order/page.
  - Retail, Wholesale, and Admin users receive role-relevant notifications (orders, wholesale approvals/rejections, cancellations, and low-stock alerts).

---

## 🛒 9. Retail Workflow

```
Register → Login → Browse Products → Select Size/Color → Add to Cart
→ View Cart → Checkout (COD) → Order Confirmed → Track Status
```

---

## 🏭 10. Wholesale Workflow

```
Register → Login → Submit Wholesale Application (business details)
→ Wait for Admin Approval → Account Upgraded to WHOLESALE_CUSTOMER
→ Browse Wholesale Prices → Check MOQ → Add to Bulk Cart
→ Place Wholesale Order → Track Status
```

---

## ⚙️ 11. Environment Variables

### `backend/.env`

| Variable | Description |
|----------|------------|
| `PORT` | Server port (default 5000) |
| `NODE_ENV` | `development` or `production` |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret for signing JWT tokens |
| `JWT_EXPIRES_IN` | Token lifetime (e.g. `7d`) |
| `CLIENT_URL` | Frontend origin for CORS |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name; required for production image uploads |
| `CLOUDINARY_API_KEY` | Cloudinary API key; required for production image uploads |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret; required for production image uploads |
| `RESERVATION_TIMEOUT_MINUTES` | Temporary cart stock reservation TTL in minutes (default `15`) |

### `frontend/.env.local`

| Variable | Description |
|----------|------------|
| `VITE_API_BASE_URL` | Backend API base URL |
| `VITE_APP_NAME` | Application name (used in titles) |

---

## 🚀 12. Installation & Setup

### Prerequisites
- Node.js 18+  
- PostgreSQL 15+  
- npm 9+  
- Git

### Step 1 – Clone
```bash
git clone https://github.com/YOUR_USERNAME/clothmart.git
cd clothmart
```

### Step 2 – Configure environment variables
```bash
cp .env.example backend/.env
# Edit backend/.env with your PostgreSQL credentials and JWT secret

cp frontend/.env.example frontend/.env.local
# VITE_API_BASE_URL is already set to http://localhost:5000/api
```

### Step 3 – Install dependencies
```bash
# Backend
cd backend && npm install

# Frontend (new terminal)
cd frontend && npm install
```

### Step 4 – Database setup
```bash
cd backend

# Generate Prisma client from schema
npm run db:generate      # → npx prisma generate

# Apply existing migrations safely without resetting or dropping data (recommended for existing DBs)
npx prisma migrate deploy
npx prisma migrate status

# (Development only) Create & apply a new migration during schema development
npm run db:migrate       # → npx prisma migrate dev

# (Optional) Backup PostgreSQL before schema changes
# pg_dump -U postgres -d clothmart_db > clothmart_backup.sql

# (Optional) Seed with sample categories and initial admin user
npm run db:seed          # → node prisma/seed.js

# Or initialize the initial administrator account idempotently
npm run admin:init       # → node src/scripts/initAdmin.js

# (Optional) Visual DB explorer
npm run db:studio        # → npx prisma studio  (opens http://localhost:5555)
```

### Step 5 – Run the application

**Terminal 1 – Backend:**
```bash
cd backend
npm run dev
# → ClothMart API running on http://localhost:5000
```

**Terminal 2 – Frontend:**
```bash
cd frontend
npm run dev
# → Vite dev server on http://localhost:5173
```

Open **http://localhost:5173** in your browser.

---

## 🔄 13. Order Lifecycle & Inventory Policies

### Order Status State Machine
```mermaid
stateDiagram-v2
    [*] --> PENDING: Order Placed (Stock Deducted)
    PENDING --> CONFIRMED: Admin Confirms Order
    PENDING --> CANCELLED: Order Cancelled (Stock Restored)
    CONFIRMED --> PROCESSING: Warehouse Packing
    CONFIRMED --> CANCELLED: Order Cancelled (Stock Restored)
    PROCESSING --> SHIPPED: Courier Handover
    PROCESSING --> CANCELLED: Order Cancelled (Stock Restored)
    SHIPPED --> DELIVERED: Delivered & Payment Collected
    DELIVERED --> [*]: Terminal State (No Transitions)
    CANCELLED --> [*]: Terminal State (No Transitions)
```

### Stock Management, Temporary Reservations & Overselling Prevention
1. **Temporary Cart Reservations (`StockReservation`):** Adding variants to Retail or Wholesale cart creates an `ACTIVE` PostgreSQL reservation with `RESERVATION_TIMEOUT_MINUTES` (default 15m) using `SELECT ... FOR UPDATE` row locking. Storefront availability equals `Physical Stock − Active Reserved Quantity`.
2. **Reservation Cleanup & Guest Merge:** Expired reservations are idempotently marked `EXPIRED` on server startup, every 60 seconds, and lazily before stock/reservation queries. Guest carts use a non-guessable `x-cart-session` key and merge safely into the user's account on login.
3. **Order Placement & Conversion (`createOrder`):** Atomically verifies active reservations, deducts physical variant stock (`stock >= quantity`), and marks reservations `CONVERTED` inside a single PostgreSQL transaction.
4. **Order Cancellation (`updateOrderStatusWorkflow`):** Transitioning an eligible (`PENDING`, `CONFIRMED`, `PROCESSING`) order to `CANCELLED` atomically restores variant quantities back into stock exactly once, creating an `InventoryAdjustment` audit record with the acting Admin ID.
5. **Product Pricing & Independent Discounts:** Products support `basePrice`, `retailDiscountPct` (`0–100%`), and `wholesaleDiscountPct` (`0–100%`) computed server-side (`20261210000000_add_product_discounts`). Historical `OrderItem.unitPrice` snapshots remain immutable.

### Delivery Tracking Lifecycle (`DeliveryStatus`)
Added via non-destructive migration `20261204000000_add_delivery_tracking`:
- **States:** `PENDING` → `CONFIRMED` → `PROCESSING` → `READY_FOR_DISPATCH` → `SHIPPED` → `OUT_FOR_DELIVERY` → `DELIVERED` (plus exception states `DELIVERY_FAILED`, `RETURNED`, `CANCELLED`).
- **Tracked Fields on `Order`:** `deliveryStatus`, `trackingNumber`, `deliveryPartner`, `deliveryNotes`, `dispatchedAt`, `deliveredAt`, and audit entries in `OrderStatusHistory.deliveryStatus`.
- **Admin Dispatch Workflow (`PATCH /api/admin/orders/:id/delivery`):** Validates allowed transitions, records tracking/partner/notes, timestamps `dispatchedAt` and `deliveredAt`, syncs `Order.status` (`PENDING`, `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`), restores variant stock on `CANCELLED`, and notifies the customer in-app.
- **Customer Visibility:** Customers see delivery status badges, tracking numbers, delivery partner info, and full status history timelines on `/orders`.

### Business Intelligence & Revenue Calculation
1. **Cancelled Orders Policy:** Cancelled orders are strictly excluded from Net Platform Revenue, Average Order Value (AOV), and sales volume figures.
2. **Reporting Timezone:** Standardized on `Asia/Dhaka (GMT+6)` for all date aggregations, trend filters, and CSV timestamp exports.
3. **Data Protection:** CSV exports and public endpoints strictly redact passwords and password hashes.

---

## 🧪 14. Testing

### Automated Unit, RBAC, Retail, Wholesale & Analytics Tests
Run the full backend test runner or individual suites:
```bash
cd backend
# Run all 10 backend suites on PostgreSQL
node tests/run-all-tests.js

# Run end-to-end HTTP integration tests against a running backend server (port 5000)
node tests/full-audit-integration.test.js
```
Individual suites:
```bash
cd backend
node tests/auth.test.js
node tests/retail.test.js
node tests/admin-init.test.js
node tests/wholesale.test.js
node tests/wholesale-approval.test.js
node tests/admin-dashboard.test.js
node tests/orders-inventory-analytics.test.js
node tests/registration-fix.test.js
```
This tests (136 assertions across 8 test suites):
- JWT signing and role preservation
- `adminOnly` rejecting `CUSTOMER` and `WHOLESALE_CUSTOMER` requests with 403 Forbidden
- `adminOnly` allowing `ADMIN` requests
- Initial Admin bcrypt verification, token generation, and dashboard access validation
- Idempotent account initialization preventing duplicate accounts or unauthorized role mutation
- Customer self-registration, role tampering prevention (strictly `CUSTOMER`), bcrypt password hashing, and duplicate email rejection (409 Conflict)
- Immediate login verification with newly registered customer credentials
- Retail product listing with search, category, and price range filtering
- **Strict Security Projection:** Verifies `wholesalePrice` is **never** leaked in retail product API responses
- **Wholesale Access Control:** Guest (401), Customer (403), Wholesale Customer (200), Admin (200)
- **Wholesale Catalogue:** Verified presence of `wholesalePrice` and product `moq` on protected endpoints
- **Server-side MOQ Validation:** Verifies that quantities below product MOQ are rejected
- **Server-side Stock Validation:** Verifies that quantities exceeding variant stock are rejected
- **Server Price Recalculation:** Subtotal and item totals independently computed on server (tamper-proof)
- **Wholesale Application Form Submission:** Regular customer can apply with trade details, duplicate pending applications strictly blocked
- **Application Gating:** Pending and rejected applicants blocked from accessing wholesale catalog
- **Admin Review & Approval:** Admin can filter, search, view details, and approve application (upgrading user role to `WHOLESALE_CUSTOMER`)
- **Admin Rejection & Resubmission:** Admin must provide rejection reason, user receives in-app notification and can revise & resubmit
- **Security Guardrails:** Admins blocked from self-approving their own applications; re-approving already approved records blocked
- **In-App Notifications:** Real-time notifications for application submission, approval, rejection, and order status updates
- **Admin Dashboard KPI Aggregation:** Real metrics computed across products, orders, sales, low-stock alerts, and customers
- **Product Management CRUD:** Creation, editing, variant-level stock aggregation, and deletion
- **Category Safe Deletion:** Enforces that categories with assigned products cannot be deleted
- **Customer Directory & Controls:** Listing with order counts, activation and deactivation controls
- **Admin Team Management & Guardrails:** Creation with creator audit trail; self-deactivation and last-admin deactivation blocked
- **Order Placement & Checkout:** Retail and wholesale cart separation, stored `OrderItem` price snapshots, COD payment method
- **Order Privacy & Scoping:** Customer strictly forbidden from accessing orders of other customers (403 Forbidden)
- **Order Status Lifecycle:** Strict sequential state transitions; invalid transitions and jumps rejected
- **Stock Restoration on Cancellation:** Cancelling order atomically returns stock and logs `InventoryAdjustment` audit
- **Variant Inventory Management:** Filter by low-stock threshold, manual stock adjustment with mandatory reason, prevention of negative inventory
- **Analytics Overview:** Net revenue excluding cancelled orders, AOV calculation, channel performance (retail vs wholesale)
- **Sanitized CSV Reports:** One-click exports for Sales, Orders, Products, Customers, and Inventory without password hashes

### Frontend Lint & Build Verification
Verify that the frontend lints and builds cleanly:
```bash
cd frontend
npm run lint
npm run build
```

---

## 📦 15. Development Progress

| Phase / Module | Description | Status |
|----------------|-------------|--------|
| **Phase 0** | Project setup, Vite, Express, Tailwind, separated architecture | ✅ Done |
| **Admin Module 1** | Admin Authentication, JWT, bcrypt, RBAC middleware, ProtectedRoute | ✅ Done |
| **Retail Phase 1** | Retail Clothing Page (`/shop/retail`), filters, search, sort, quick view modal, cart integration, strict security projection (no wholesalePrice) | ✅ Done |
| **Wholesale Phase 1** | Wholesale Clothing Page (`/shop/wholesale`), Product Details (`/shop/wholesale/:slug`), MOQ badges, BulkQuantitySelector, Wholesale Cart, access gates (Guest/Customer/Pending/Approved), backend MOQ & stock validation | ✅ Done |
| **Phase 2** | Wholesale Customer Application Form (`/wholesale/apply`), Status Tracking (`/wholesale/application-status`), Admin Review & Approval System (`/admin/wholesale-applications`), In-App Notifications & Audit Trail | ✅ Done |
| **Phase 3** | Complete Admin Dashboard (`/admin/dashboard`, `/admin/products`, `/admin/categories`, `/admin/inventory`, `/admin/customers`, `/admin/wholesale-customers`, `/admin/orders`, `/admin/admins`, `/admin/analytics`, `/admin/notifications`, `/admin/settings`) | ✅ Done |
| **Phase 4** | Order Checkout & Transactional Order Management (`/cart`, `/checkout`, `/orders`, `/admin/orders`, `/admin/inventory`, `OrderStatusHistory`, `InventoryAdjustment`, atomic stock rollback) | ✅ Done |
| **Phase 5** | Analytics Dashboard & Reporting (`/admin/analytics`, Asia/Dhaka GMT+6 timezone, AOV, Retail vs Wholesale comparison, sanitized CSV export center) | ✅ Done |
| **Database & Auth Fix** | PostgreSQL database initialization (`clothmart_db` on port 5432), credentials alignment, input focus loss resolution on RegisterPage, and comprehensive test suite validation | ✅ Verified & Done |
| **Full Project Audit** | End-to-end 10-phase audit: PostgreSQL & Prisma verification, 24/24 live HTTP integration checks, 10/10 backend test suites, `oxlint` (0 errors), and Vite production build | ✅ Verified & Done |
| **Audit Completion** | Prisma baseline migration (`0_init`) applied cleanly with zero data loss, `oxlint` warnings reduced from 128 to 46 (0 errors), Vite build & all 10+1 test suites passing | ✅ Verified & Done |
| **Phase 2 & 9 Closure** | `pg_dump` backup created (`77,177` bytes), `prisma migrate status` up to date (`0_init`), 24/24 HTTP integration & 10/10 backend suites passing; live Chrome UI automation unavailable (`NOT TESTED` — manual UI checklist provided) | ✅ Phase 2 Done / ⏳ Browser UI Manual |
| **Wholesale UI Repair** | Fixed `WholesaleShopPage.jsx` runtime `useNavigate` `ReferenceError`, Quick View modal state bug, missing mobile filter drawer, Quick Form missing required fields (`contactPerson`, `businessEmail`, `description`), `checkingStatus` loader; wrapped `/dashboard` & `/wholesale/dashboard` in `PublicLayout` and added Wholesale navigation links in `CustomerDashboard` & `AdminSidebar` | ✅ Verified & Done |
| **Retail-First & Checkout Flow** | Set `/` default homepage to `RetailShopPage`, preserved guest cart & `?type=` checkout redirect across `CartPage` → `LoginPage`/`RegisterPage` → `CheckoutPage`, added Retail vs Wholesale account-type selector in `RegisterPage` (guiding Wholesale applicants to `/wholesale/apply` without self-assigning roles), and added dedicated `Wholesale` section in `Footer.jsx` | ✅ Verified & Done |
| **Wholesale Portal Access & UI** | Added `refreshUser()` (`/api/auth/me`) in `AuthContext` to sync post-approval `WHOLESALE_CUSTOMER` role automatically, fixed `WholesaleShopPage` & `WholesaleApplicationStatusPage` approval sync, upgraded `WholesaleDashboard` (merchant profile + bulk orders), and added Wholesale Customer navigation in `Navbar` | ✅ Verified & Done |
| **Delivery Tracking & Order UX** | Added `DeliveryStatus` enum & tracking fields (`20261204000000_add_delivery_tracking` migration), `PATCH /api/admin/orders/:id/delivery`, fixed `getAdminOrders` search/date/awaiting-dispatch filters & `variantSize`/`variantColor` display, and upgraded Admin `OrdersPage` + Customer `CustomerOrdersPage` timelines | ✅ Verified & Done |

---

## 📜 16. License

MIT © ClothMart
