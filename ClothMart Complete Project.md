# ClothMart — Complete Project Documentation

> **Document Purpose:** Single source of truth for the ClothMart full-stack e-commerce platform, verified directly against the current repository source code, `package.json`, `backend/prisma/schema.prisma`, route modules, services, frontend components, and deployment configuration.  
> **Last Verified:** 2026-12-27  
> **Live Production Domain:** https://www.clothmart.app/

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Complete Technology Stack](#2-complete-technology-stack)
3. [Complete System Architecture](#3-complete-system-architecture)
4. [User Roles and Permissions](#4-user-roles-and-permissions)
5. [Complete Feature Documentation](#5-complete-feature-documentation)
6. [Database Documentation](#6-database-documentation)
7. [Backend API Documentation](#7-backend-api-documentation)
8. [Authentication and Security](#8-authentication-and-security)
9. [Order, Payment, and Delivery System](#9-order-payment-and-delivery-system)
10. [Email and Real-Time Communication](#10-email-and-real-time-communication)
11. [Frontend Structure](#11-frontend-structure)
12. [Deployment and Environment Configuration](#12-deployment-and-environment-configuration)
13. [Testing and Performance](#13-testing-and-performance)
14. [Current Implementation Status and Future Roadmap](#14-current-implementation-status-and-future-roadmap)

---

## 1. Project Overview

| Attribute | Details |
|---|---|
| **Project Name** | ClothMart |
| **Project Type** | Full-Stack E-commerce Platform |
| **Business Model** | Retail (B2C) and Wholesale (B2B) |
| **Target Market** | Bangladesh (Currency: BDT / ৳) |
| **Live Website** | https://www.clothmart.app/ |
| **Academic Course** | CSE 3292 – Software Development III |
| **Team Lead** | MD. Shakil Ahammed |
| **Team Member** | Ashiqul Islam |

### Purpose & Problems Solved
ClothMart unifies everyday consumer clothing shopping (**Retail / B2C**) and verified bulk trade (**Wholesale / B2B**) inside one platform tailored for Bangladesh. It addresses:
- **Fragmented Retail & Wholesale Operations:** Separate storefronts, pricing tiers, Minimum Order Quantity (MOQ) rules, and visibility controls managed from a single Admin Dashboard.
- **Inventory Overselling:** Atomic PostgreSQL row-locked stock reservations (`StockReservation`) with expiration and single-time cancellation stock restoration.
- **Manual Order & Delivery Tracking:** Unified 3-step order progression paired with Steadfast and Pathao courier integrations and printable PDF receipts.
- **Customer Trust & Support:** Real-time Socket.IO multi-admin live chat, verified customer reviews, return/exchange requests, and automated SMTP transactional emails.
- **Financial Visibility:** A strictly `.env`-locked Super Admin **Business Finance & Investment** module tracking investments, expenses, procurement, and cash entries.

### Target Users
1. **Retail Customers (`CUSTOMER`):** Individual shoppers purchasing apparel at unit retail prices via Cash on Delivery.
2. **Wholesale Buyers (`WHOLESALE_CUSTOMER`):** Approved boutiques, shopkeepers, and distributors purchasing bulk lots above MOQ at wholesale prices.
3. **Administrators (`ADMIN`):** Staff managing products, categories, orders, inventory, couriers, banners, CMS/footer, coupons, and live chat support.
4. **Super Admin Owner (`.env`-verified `ADMIN`):** Platform owner with exclusive access to Business Finance & Investment APIs and staff permission controls.

---

## 2. Complete Technology Stack

Versions verified directly from `frontend/package.json` and `backend/package.json`.

### Frontend (`frontend/package.json`)
| Layer | Technology / Package | Version | Purpose |
|---|---|---|---|
| UI Library | `react` / `react-dom` | `^19.3.1` | Component-based SPA rendering |
| Build Tool | `vite` | `^8.3.6` | Fast dev server, HMR, and Rollup/Rolldown production bundler |
| Routing | `react-router-dom` | `^7.18.6` | Client-side SPA routing, nested layouts, route guards |
| Styling | `tailwindcss` / `postcss` / `autoprefixer` | `^3.4.19` / `^8.5.33` / `^10.7.0` | Utility-first responsive CSS |
| HTTP Client | `axios` | `^1.21.1` | REST API client with auth/session interceptors |
| Real-time | `socket.io-client` | `^4.8.4` | Real-time customer support chat |
| Icons | `lucide-react` | `^1.79.0` | Consistent vector UI icons |
| PDF Generation | `jspdf` / `jspdf-autotable` | `^4.2.1` / `^5.0.9` | Client-side printable `.pdf` order receipts (lazy-loaded) |
| Linter | `oxlint` | `^1.90.0` | Fast static JavaScript/React linting |

### Backend (`backend/package.json`)
| Layer | Technology / Package | Version | Purpose |
|---|---|---|---|
| Runtime | Node.js (ESM `"type": "module"`) | — | Server execution environment |
| Web Framework | `express` | `^4.21.1` | REST API routing and middleware pipeline |
| Database | PostgreSQL (`pg`) | `^8.16.3` | Primary relational database |
| ORM | `prisma` / `@prisma/client` / `@prisma/adapter-pg` | `^7.0.0` | Schema management, migrations, type-safe queries |
| Authentication | `jsonwebtoken` | `^9.0.2` | Stateless JWT token signing & verification |
| Password Hashing | `bcryptjs` | `^2.4.3` | Salted password hashing |
| Validation | `express-validator` | `^7.2.0` | Server-side request body validation |
| CORS | `cors` | `^2.8.5` | Cross-origin resource sharing & preflight handling |
| Logging | `morgan` | `^1.10.0` | HTTP request logging (development) |
| File Uploads | `multer` | `^1.4.5-lts.1` | Multipart image/attachment handling |
| Email Service | `nodemailer` | `^10.6.7` | SMTP transactional email delivery |
| Real-time | `socket.io` | `^4.8.4` | Bi-directional WebSocket chat events |
| Environment | `dotenv` | `^16.4.5` | `.env` configuration loading |
| Dev Server | `nodemon` | `^3.1.7` | Auto-reloading backend development server |

### Infrastructure & External Services
| Category | Technology | Status |
|---|---|---|
| Image Storage | Cloudinary (`backend/src/services/cloudinaryUpload.service.js`) | `IMPLEMENTED` |
| Courier APIs | Steadfast & Pathao (`backend/src/services/courier/`) | `IMPLEMENTED` |
| Payment System | Cash on Delivery (`PaymentMethod.CASH_ON_DELIVERY`) | `IMPLEMENTED` |
| Online Gateways | SSLCommerz / Stripe / bKash / Nagad | `NOT IMPLEMENTED` |
| Hosting | Vercel (Frontend SPA + Backend API) | `IMPLEMENTED` |
| Development Tools | `nodemon`, `vite`, `oxlint`, Prisma Studio (`db:studio`) | `IMPLEMENTED` |

---

## 3. Complete System Architecture

ClothMart uses a **decoupled client-server architecture**:
- The **React + Vite SPA** communicates with the **Express REST API** over HTTPS/JSON via Axios (`frontend/src/services/api.js`) with JWT `Authorization` headers and guest cart session headers (`x-cart-session`).
- **Prisma ORM v7** (`@prisma/adapter-pg`) manages all reads, writes, row-level locks (`FOR UPDATE`), and multi-step atomic transactions against **PostgreSQL**.
- **Socket.IO** (`backend/src/realtime/`) powers low-latency customer-to-staff support chat with typing indicators, online presence, and read receipts.
- **Cloudinary** handles signed/direct and backend-assisted image uploads for products, categories, banners, avatars, reviews, returns, and chat attachments.
- **Nodemailer SMTP** dispatches database-gated transactional emails (`email_notification_settings` in `StoreSetting`).
- **Courier Providers (Steadfast & Pathao)** integrate via encrypted database credentials and webhook callbacks (`POST /api/courier/webhooks/:provider`).

### 3.1 Overall System Architecture

```mermaid
flowchart LR
    U["Customer / Wholesale / Admin Browser"] --> FE["React 19 + Vite SPA (Vercel)"]
    FE -- "HTTPS REST (Axios + JWT)" --> BE["Express 4 API Server (Vercel)"]
    FE <-- "WebSocket (Socket.IO)" --> RT["Socket.IO Realtime Server"]
    BE --> MW["CORS -> Body Parser -> Auth/RBAC -> Validators"]
    MW --> SVC["Service Layer (27 Modules)"]
    SVC --> ORM["Prisma ORM v7 (@prisma/adapter-pg)"]
    ORM --> DB["PostgreSQL Database (39 Models)"]
    SVC --> CLD["Cloudinary Media Storage"]
    SVC --> SMTP["SMTP Email (Nodemailer)"]
    SVC --> COUR["Steadfast & Pathao Courier APIs"]
    COUR -- "Webhooks" --> BE
```

### 3.2 User Authentication Flow

```mermaid
sequenceDiagram
    participant Client as React SPA
    participant API as Express /api/auth
    participant Auth as auth.service / passwordReset
    participant DB as PostgreSQL (Prisma)
    participant Mail as Nodemailer SMTP

    Client->>API: POST /api/auth/login (or /register, /google)
    API->>Auth: Validate input & verify bcrypt/Google ID token
    Auth->>DB: Query/Create User + check UserLoginDevice
    DB-->>Auth: User record + role + wholesaleStatus
    Auth-->>Client: JWT token + safe user profile
    Auth--)Mail: Optional Welcome / New Device Alert (non-blocking)
    Client->>API: Subsequent calls with Authorization: Bearer JWT
    API->>DB: protect middleware verifies token & loads user
```

### 3.3 Retail Order Workflow

```mermaid
flowchart LR
    A["Browse Retail Storefront"] --> B["Add to Cart (Optimistic UI)"]
    B --> C["POST /api/reservations (FOR UPDATE Lock)"]
    C --> D["Checkout: Contact + Delivery Address"]
    D --> E["Validate Coupon + Calc Delivery (70 / 120 BDT)"]
    E --> F["POST /api/orders (Atomic DB Transaction)"]
    F --> G["Deduct Stock + Convert Reservation + Clear DB Cart"]
    G --> H["Order Confirmation + Download PDF Receipt"]
```

### 3.4 Wholesale Application & Approval Workflow

```mermaid
flowchart TD
    A["Customer / Guest"] --> B["POST /api/wholesale/apply"]
    B --> C["WholesaleApplication (status: PENDING)"]
    C --> D["Admin Reviews in /admin/wholesale-applications"]
    D -- "Approve" --> E["Role = WHOLESALE_CUSTOMER, status = APPROVED"]
    D -- "Reject (+ reason)" --> F["status = REJECTED (Can Re-Apply)"]
    E --> G["Access /shop/wholesale, Wholesale Prices & MOQ Lots"]
    E -- "Admin Revoke" --> H["Access Revoked"]
```

### 3.5 Admin Order Management Workflow (3-Step + Terminal Cancelled)

```mermaid
stateDiagram-v2
    [*] --> PENDING : Order Placed (Step 1: We call to confirm)
    PENDING --> CONFIRMED : Admin Confirms Order
    PENDING --> CANCELLED : Cancel + Reason (Stock Restored)
    CONFIRMED --> SHIPPED : Mark as Shipped / Book Courier
    CONFIRMED --> DELIVERED : Mark as Delivered
    CONFIRMED --> CANCELLED : Cancel + Reason (Stock Restored)
    SHIPPED --> DELIVERED : Mark as Delivered (Step 3: Delivered, you pay)
    SHIPPED --> CANCELLED : Cancel + Reason (No Auto Stock Restore if Shipped)
    DELIVERED --> [*] : Terminal (COD Payment Managed Separately)
    CANCELLED --> [*] : Terminal (Preserved in DB)
```

> **Note:** Legacy `PROCESSING` records seamlessly map inside **Step 2 (`We pack and ship`)** and can transition to `SHIPPED`, `DELIVERED`, or `CANCELLED`.

### 3.6 Database Relationship Overview

```mermaid
erDiagram
    User ||--o{ Address : has
    User ||--o| Cart : owns
    User ||--o{ Order : places
    User ||--o{ WholesaleApplication : submits
    User ||--o{ Review : writes
    User ||--o{ WishlistItem : saves
    User ||--o{ ReturnRequest : requests
    User ||--o{ UserLoginDevice : logs
    Category ||--o{ Product : contains
    Category ||--o{ Category : parent_of
    Product ||--o{ ProductImage : has
    Product ||--o{ ProductVariant : has
    Cart ||--o{ CartItem : contains
    Order ||--o{ OrderItem : includes
    Order ||--o{ OrderStatusHistory : tracks
    Order ||--o{ Shipment : dispatches
    Shipment ||--o{ ShipmentStatusHistory : logs
    ProductVariant ||--o{ StockReservation : reserves
    ProductVariant ||--o{ InventoryAdjustment : audits
    SupportConversation ||--o{ SupportMessage : contains
    SupportConversation ||--o{ SupportConversationParticipant : joins
```

---

## 4. User Roles and Permissions

Defined by `enum Role` in `backend/prisma/schema.prisma` and enforced in `backend/src/middlewares/adminMiddleware.js`:

| Role | Access Scope | Restrictions |
|---|---|---|
| **`CUSTOMER`** | Retail storefront, cart, checkout, order history/tracking, PDF receipt, wishlist, reviews, returns, support tickets, live chat, wholesale application. | Blocked from `/api/products/wholesale*`, `/api/admin/*`, and placing wholesale orders. |
| **`WHOLESALE_CUSTOMER`** | Requires `wholesaleStatus === 'APPROVED'`. Wholesale storefront, wholesale pricing, MOQ bulk lots, B2B dashboard, orders, chat. | Blocked from placing Retail orders and accessing `/api/admin/*`. |
| **`ADMIN`** | Full Admin Dashboard (`/admin/*`): products, categories, inventory, orders, delivery/couriers, banners, CMS/footer, coupons, reviews, returns, wholesale approvals, analytics, audit logs, live chat inbox. | **Blocked (`403`)** from `/api/admin/business-finance/*` and `/api/admin/finance` unless matching `.env` Super Admin credentials. |
| **`SUPER ADMIN` (`.env` Owner)** | Verified strictly via `isEnvSuperAdmin(user)` matching backend `.env` email (`SUPER_ADMIN_EMAIL` / `ADMIN_EMAIL`) **and** confirming password env var is configured (`SUPER_ADMIN_PASSWORD` / `ADMIN_PASSWORD`). | Database `isSuperAdmin` flag alone **never** grants access. Exclusive access to Business Finance & Investment and staff permission endpoints (`setStaffPermission`, `assign`). |

---

## 5. Complete Feature Documentation

### A. Retail Customer Features
- **Registration & Login (`IMPLEMENTED`):** Email/password auth with `bcryptjs` and JWT (`LoginPage.jsx`, `RegisterPage.jsx`).
- **Google Authentication (`IMPLEMENTED`):** Google OAuth sign-in via `POST /api/auth/google` and `GoogleSignInButton.jsx`.
- **Forgot Password & OTP Verification (`IMPLEMENTED`):** HMAC-hashed OTP stored in `PasswordResetOtp` with rate limits (`ForgotPasswordPage.jsx`, `VerifyOtpPage.jsx`, `ResetPasswordPage.jsx`).
- **Customer Profile & Address Management (`IMPLEMENTED`):** Edit name/phone/avatar, change password, delete account, and manage saved shipping addresses (`CustomerDashboard.jsx`).
- **Product Browsing, Search & Filtering (`IMPLEMENTED`):** Category landing pages, live search (`LiveSearchBar.jsx`), price/size/color/stock/badge filters, sorting, and pagination (`RetailShopPage.jsx`, `ShopPage.jsx`, `CategoryLandingPage.jsx`).
- **Product Details, Variants, Lightbox & Related Products (`IMPLEMENTED`):** Full-image `object-contain` display, shared zoomable `ProductImageLightbox.jsx` with keyboard/swipe navigation, size/color variants, Frequently Bought Together, and dynamic same-category Related Products below Customer Reviews (`RetailProductDetailsPage.jsx`).
- **Shopping Cart (`IMPLEMENTED`):** Optimistic UI add/remove/update with rollback on API failure, duplicate-click guards, strict `user:<id>` / rotated `guest:<sessionKey>` isolation, and independent Add/Remove toggle buttons on product cards (`CartContext.jsx`, `RetailProductCard.jsx`, `CartPage.jsx`).
- **Wishlist (`IMPLEMENTED`):** Guest + authenticated merge support (`WishlistPage.jsx`, `WishlistContext.jsx`).
- **Checkout (`IMPLEMENTED`):** Reference-based `1 Contact` + `2 Delivery address` cards (cascading Bangladesh Division → District → Area dropdowns + optional Delivery Note), coupon validation, manual unchecked-by-default Terms & Conditions checkbox, and Express Buy Now mode (`CheckoutPage.jsx`).
- **Cash on Delivery & Delivery Charge Calculation (`IMPLEMENTED`):** Server-validated `৳70` (Inside Dhaka) / `৳120` (Outside Dhaka) delivery charges added to final total (`orderPricing.js`, `order.service.js`).
- **Order Confirmation, History, Tracking & PDF Receipt (`IMPLEMENTED`):** Merged Order Confirmation screen with copyable Order ID, exact 3-step `What happens next` wording, downloadable genuine `.pdf` receipt (`orderReceipt.js` via `jsPDF` + `jspdf-autotable`), `CustomerOrdersPage.jsx` with live 30s background sync, `OrderProgressTracker.jsx`, and `TrackOrderPage.jsx`.
- **Product Reviews & Ratings (`IMPLEMENTED`):** Approved review aggregation, helpful votes, and image upload (`ProductReviewsSection.jsx`).
- **Return & Exchange Requests (`IMPLEMENTED`):** Customer request form with image uploads (`ReturnRequestsPage.jsx`).
- **Customer Support Chat (`IMPLEMENTED`):** Real-time Socket.IO chat widget with image preview before sending (`LiveChatWidget.jsx`).

### B. Wholesale Features
- **Wholesale Application & Status Tracking (`IMPLEMENTED`):** Apply for B2B access, view pending/approved/rejected status, and re-apply if rejected (`WholesaleApplyPage.jsx`, `WholesaleApplicationStatusPage.jsx`).
- **Admin Approval / Rejection / Revoke (`IMPLEMENTED`):** Complete review workflow with rejection reason and revocation (`WholesaleApplicationsPage.jsx`, `WholesaleCustomersPage.jsx`).
- **Wholesale Dashboard & Storefront (`IMPLEMENTED`):** Dedicated `/shop/wholesale`, `/wholesale/shop`, `/shop/wholesale/:slug`, and `/wholesale/dashboard`.
- **Wholesale Pricing, MOQ & Bulk Ordering (`IMPLEMENTED`):** Wholesale unit pricing, discounts, MOQ enforcement on both frontend (`BulkQuantitySelector.jsx`, `CartContext.jsx`) and backend (`order.service.js`, `reservation.service.js`), and shared `ProductImageLightbox.jsx`.
- **Wholesale Order Restrictions (`IMPLEMENTED`):** Only approved `WHOLESALE_CUSTOMER` or `ADMIN` accounts can browse wholesale products or submit wholesale orders; wholesale accounts are blocked from Retail checkout.

### C. Admin Dashboard Features
- **Dashboard Overview (`IMPLEMENTED`):** Clickable statistics cards navigating directly to management modules (`DashboardOverview.jsx`, `StatCard.jsx`). Uses minimal pulsing **ClothMart** wordmark loader (`BrandTextLoader`) instead of rotating spinners.
- **Product & Category Management (`IMPLEMENTED`):** Full CRUD, safe deletion with transactional category reassignment, `showOnRetail` / `showOnWholesale` visibility toggles, `showInNav` dynamic Navbar control, and centralized `UniversalImageEditor.jsx` (crop, zoom, rotate, presets).
- **Inventory & Low Stock Alerts (`IMPLEMENTED`):** Stock adjustment history (`InventoryAdjustment`) and synchronized low-stock counts (`InventoryPage.jsx`).
- **3-Step Order Management (`IMPLEMENTED`):** Four clickable status cards (`Pending Confirmation`, `Confirmed / Packing & Shipped`, `Delivered`, `Cancelled`), search/channel/date filters, contextual action buttons, required cancellation reason dialog, `OrderProgressTracker`, and full price breakdown (`OrdersPage.jsx`).
- **Customer & Admin Team Management (`IMPLEMENTED`):** Profile edits, active/inactive toggles, admin creation (`CustomersPage.jsx`, `AdminManagementPage.jsx`).
- **Banner, Website Content & Footer Management (`IMPLEMENTED`):** Portal-specific banners (`16:5`, `16:6`, `16:7`, `16:9`, `3:2`, `1:1`, `4:5`), `Footer Management → Policy & Support` CRUD/reorder/restore defaults, and rich-text policy page CMS (`AdminBannersPage.jsx`, `AdminWebsiteContentPage.jsx`, `FooterManagementSection.jsx`).
- **Coupons & Campaigns (`IMPLEMENTED`):** Percentage/fixed discounts, usage limits, min order amounts, and storefront scope (`AdminCouponsPage.jsx`).
- **Reviews, Returns & Support Tickets (`IMPLEMENTED`):** Moderation, return status updates, and ticket management (`AdminEngagementPage.jsx`).
- **Courier Integration (`IMPLEMENTED`):** Steadfast & Pathao credential configuration (encrypted), connection test, shipment booking, manual sync, and webhook ingestion (`AdminDeliveryPage.jsx`, `CourierSettingsSection.jsx`, `CourierShipmentPanel.jsx`).
- **Multi-Admin Live Support Inbox (`IMPLEMENTED`):** Shared conversation queue, claim/assign/reassign, status updates, typing indicators, online presence, read receipts (`AdminSupportChatPage.jsx`).
- **Store Settings & Email Policy (`IMPLEMENTED`):** Toggles for Order, Payment, and Delivery transactional emails (`AdminSettingsPage.jsx`, `EmailNotificationSettingsSection.jsx`).
- **Analytics, CSV Export & Audit Logs (`IMPLEMENTED`):** Sales charts, CSV downloads, and admin action logs (`AnalyticsPage.jsx`, `AdminAuditLogsPage.jsx`).
- **In-App Notification Bell / Dropdown UI (`NOT IMPLEMENTED` — Intentionally Removed from UI):** Removed from `Navbar.jsx`, `AdminHeader.jsx`, `AdminSidebar.jsx`, and `routes/index.jsx`. Legacy backend route and unused frontend files remain on disk.

### D. Super Admin Features (`.env`-Locked Owner Only)
- **Business Finance Dashboard (`IMPLEMENTED`):** Overview of investments, purchasing costs, expenses, revenue, net profit/loss, and cash balance in ৳ (`BusinessFinancePage.jsx`, `AdminFinancePage.jsx`).
- **Investments, Expenses, Procurements & Cash Entries (`IMPLEMENTED`):** Full CRUD + CSV export under `/api/admin/business-finance/*` strictly guarded by `superAdminOnly`.

---

## 6. Database Documentation

- **Database Engine:** PostgreSQL
- **ORM:** Prisma ORM `^7.0.0` (`@prisma/adapter-pg`), generated client at `backend/generated/prisma`
- **Schema File:** `backend/prisma/schema.prisma` (1,144 lines)
- **Counts (Verified):** **39 Models**, **20 Enums**, **19 Migrations** (`0_init` through `20261222010000_add_user_login_devices`)

### Complete List of Enums (20)
`Role`, `ApplicationStatus`, `OrderStatus`, `DeliveryStatus`, `OrderType`, `PaymentMethod`, `ReservationStatus`, `ReviewStatus`, `ReturnRequestType`, `ReturnRequestStatus`, `TicketStatus`, `AuthProvider`, `CouponDiscountType`, `BannerPortal`, `CourierProvider`, `CourierEnvironment`, `NormalizedShipmentStatus`, `SupportConversationStatus`, `SupportParticipantRole`, `SupportMessageType`.

### Complete Model Reference Table (39 Models)
| Model | Purpose | Important Fields | Key Relationships |
|---|---|---|---|
| `User` | Accounts for Retail, Wholesale, and Admin users | `id`, `email`, `password`, `role`, `authProvider`, `isActive`, `isSuperAdmin`, `canAccessSupportChat` | Has many `Address`, `Order`, `Review`, `WishlistItem`, `WholesaleApplication`, `UserLoginDevice`, one `Cart` |
| `BusinessInvestment` | Capital invested in ClothMart | `id`, `amount`, `source`, `date` | Finance ledger (Super Admin) |
| `BusinessExpense` | Operational business expenses | `id`, `category`, `amount`, `date` | Finance ledger (Super Admin) |
| `ProductProcurement` | Bulk stock purchasing costs | `id`, `productName`, `quantity`, `totalCost` | Finance ledger (Super Admin) |
| `FinanceCashEntry` | Manual cash inflow/outflow entries | `id`, `entryType`, `amount`, `date` | Finance ledger (Super Admin) |
| `FooterLink` | CMS-managed footer links | `id`, `title`, `url`, `isEnabled`, `showOnRetail`, `showOnWholesale`, `sortOrder` | Standalone CMS table |
| `WebsitePageContent` | Rich-text policy/info page CMS | `id`, `slug`, `title`, `contentHtml`, `isPublished` | Standalone CMS table |
| `WholesaleApplication` | B2B merchant access requests | `id`, `userId`, `businessName`, `status`, `rejectionReason` | Belongs to `User` |
| `Notification` | Legacy in-app notification records | `id`, `userId`, `title`, `message`, `isRead` | Belongs to `User` |
| `Category` | Hierarchical product categories (`categories`) | `id`, `name`, `slug`, `showInNav`, `showOnRetail`, `showOnWholesale`, `parentId`, `sizeGuide` | Self-relation (`parent`/`children`), has many `Product` |
| `Product` | Catalog items with retail/wholesale pricing | `id`, `name`, `slug`, `basePrice`, `retailPrice`, `wholesalePrice`, `moq`, `showOnRetail`, `showOnWholesale`, `isActive` | Belongs to `Category`, has many `ProductImage`, `ProductVariant`, `Review`, `OrderItem` |
| `ProductImage` | Product gallery photos | `id`, `productId`, `url`, `isPrimary` | Belongs to `Product` |
| `ProductVariant` | Size/color SKU & stock records | `id`, `productId`, `size`, `color`, `sku`, `stock` | Belongs to `Product`, has many `StockReservation`, `InventoryAdjustment`, `CartItem` |
| `Address` | Customer saved shipping addresses | `id`, `userId`, `recipientName`, `phone`, `division`, `district`, `city`, `street` | Belongs to `User` |
| `Cart` | User-scoped persistent shopping cart | `id`, `userId` | One-to-one with `User`, has many `CartItem` |
| `CartItem` | Individual cart line item | `id`, `cartId`, `variantId`, `quantity` | Belongs to `Cart` & `ProductVariant` |
| `StockReservation` | Temporary locked stock during shopping | `id`, `userId`, `sessionKey`, `variantId`, `orderType`, `quantity`, `status`, `expiresAt` | Belongs to `ProductVariant` |
| `Order` | Retail & Wholesale orders | `id`, `userId`, `orderType`, `status`, `deliveryStatus`, `totalAmount`, `shippingAddress` (JSON), `paymentMethod`, `trackingNumber`, `deliveryPartner` | Belongs to `User`, has many `OrderItem`, `OrderStatusHistory`, `Shipment` |
| `OrderItem` | Immutable price snapshot per line item | `id`, `orderId`, `productId`, `variantId`, `productName`, `unitPrice`, `quantity`, `subtotal` | Belongs to `Order` (safe nullable FKs on product delete) |
| `OrderStatusHistory` | Audit trail of order/delivery transitions | `id`, `orderId`, `status`, `deliveryStatus`, `notes`, `changedById` | Belongs to `Order` & `User` |
| `InventoryAdjustment` | Stock change audit records | `id`, `variantId`, `previousStock`, `changedQuantity`, `newStock`, `reason`, `adminId` | Belongs to `ProductVariant` |
| `WishlistItem` | Saved customer wishlist entries | `id`, `userId`, `productId` | Belongs to `User` & `Product` |
| `Review` | Product ratings and comments | `id`, `productId`, `userId`, `rating`, `comment`, `status`, `helpfulCount` | Belongs to `Product` & `User` |
| `ReturnRequest` | Return/exchange requests | `id`, `orderId`, `userId`, `type`, `status`, `reason` | Belongs to `User` / `Order` |
| `SupportTicket` | Contact/support form submissions | `id`, `userId`, `subject`, `message`, `status` | Optional relation to `User` |
| `NewsletterSubscriber` | Email newsletter subscribers | `id`, `email`, `createdAt` | Unique email constraint |
| `StoreSetting` | Key-value JSON settings (`email_notification_settings`, etc.) | `id`, `key`, `value` | Unique `key` |
| `Coupon` | Discount coupons & usage limits | `id`, `code`, `discountType`, `discountValue`, `minOrderAmount`, `usageLimit`, `usedCount`, `appliesTo` | Unique `code` |
| `AuditLog` | Admin action audit log | `id`, `adminId`, `action`, `entityType`, `entityId`, `metadata` | Tracks sensitive admin actions |
| `Banner` | Retail/Wholesale hero carousel banners | `id`, `portal`, `imageUrl`, `title`, `linkUrl`, `sortOrder`, `isActive` | Enum `BannerPortal` |
| `CourierConfig` | Encrypted Steadfast/Pathao credentials | `id`, `provider`, `environment`, `isEnabled`, `credentialsEncrypted` | Unique per provider |
| `Shipment` | Booked courier consignments | `id`, `orderId`, `provider`, `consignmentId`, `trackingCode`, `trackingUrl`, `status` | Belongs to `Order`, has many `ShipmentStatusHistory` |
| `ShipmentStatusHistory` | Courier tracking status timeline | `id`, `shipmentId`, `status`, `providerStatus`, `message`, `source` | Belongs to `Shipment` |
| `CourierWebhookEvent` | Logged incoming courier webhook payloads | `id`, `provider`, `eventType`, `payload`, `processed` | Webhook idempotency/audit |
| `PasswordResetOtp` | HMAC-hashed OTP codes with expiry | `id`, `userId`, `otpHash`, `expiresAt`, `attempts`, `usedAt` | Belongs to `User` |
| `SupportConversation` | Live chat thread | `id`, `customerId`, `assignedModeratorId`, `portal`, `status`, `lastMessageAt` | Has many `SupportMessage`, `SupportConversationParticipant` |
| `SupportMessage` | Individual live chat message/attachment | `id`, `conversationId`, `senderId`, `senderRole`, `message`, `attachmentUrl`, `isReadByCustomer` | Belongs to `SupportConversation` |
| `SupportConversationParticipant` | Chat thread participant membership/read state | `id`, `conversationId`, `userId`, `role` | Belongs to `SupportConversation` & `User` |
| `UserLoginDevice` | Known login devices for new-device alerts | `id`, `userId`, `deviceHash`, `lastSeenAt` | Belongs to `User` |

### Notable Database Gap
- `Order` currently has **no dedicated `paymentStatus` column** (only `paymentMethod PaymentMethod @default(CASH_ON_DELIVERY)`). Adding `paymentStatus` (`UNPAID`, `PAID`, `PARTIALLY_REFUNDED`, `REFUNDED`) is a planned future improvement.

### Migration History (19 Migrations)
`0_init`, `20261204000000_add_delivery_tracking`, `20261210000000_add_product_discounts`, `20261210100000_add_stock_reservations`, `20261211000000_add_ux_reviews_wishlist_support`, `20261211010000_add_product_badges_and_parent_category`, `20261211020000_add_product_details_and_size_guide`, `20261212000000_add_coupons_and_audit_logs`, `20261212010000_add_category_landing_fields`, `20261213000000_add_portal_banners`, `20261214000000_add_courier_shipments`, `20261216000000_add_google_oauth_fields`, `20261216100000_add_password_reset_otps`, `20261219010000_add_category_storefront_visibility`, `20261221000000_add_product_visibility_and_safe_delete`, `20261221120000_add_business_finance_module`, `20261221140000_add_footer_links_and_page_contents`, `20261222000000_add_live_support_chat`, `20261222010000_add_user_login_devices`.

---

## 7. Backend API Documentation

All routes are mounted in `backend/src/app.js` across **16 route modules**.

### Authentication (`/api/auth` — `auth.routes.js`)
| HTTP Method | Endpoint | Purpose | Auth | Role |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Register new customer account | Public | Any |
| `POST` | `/api/auth/login` | Login with email & password | Public | Any |
| `POST` | `/api/auth/google` | Google OAuth login/signup | Public | Any |
| `POST` | `/api/auth/forgot-password/request` | Request password reset OTP (rate limited) | Public | Any |
| `POST` | `/api/auth/forgot-password/verify-otp` | Verify reset OTP (rate limited) | Public | Any |
| `POST` | `/api/auth/forgot-password/reset` | Reset password with verified OTP | Public | Any |
| `GET` | `/api/auth/me` | Fetch authenticated user profile | JWT | Authenticated |
| `PATCH` | `/api/auth/profile` | Update user profile details | JWT | Authenticated |
| `POST` | `/api/auth/avatar` | Upload user avatar image | JWT | Authenticated |
| `PATCH` | `/api/auth/change-password` | Change account password | JWT | Authenticated |
| `DELETE` | `/api/auth/account` | Delete own account | JWT | Authenticated |
| `GET/POST` | `/api/auth/addresses` | List / create saved addresses | JWT | Authenticated |
| `PATCH/DELETE` | `/api/auth/addresses/:id` | Update / delete saved address | JWT | Authenticated |
| `POST` | `/api/auth/admin/create` | Create new Admin account | JWT | `ADMIN` |

### Products (`/api/products` — `product.routes.js`)
| HTTP Method | Endpoint | Purpose | Auth | Role |
|---|---|---|---|---|
| `GET` | `/api/products/retail` | List/search/filter retail products | Public | Any |
| `GET` | `/api/products/retail/:slug` | Retail product details + related items | Public | Any |
| `GET` | `/api/products/wholesale` | List wholesale products | JWT | `WHOLESALE_CUSTOMER`, `ADMIN` |
| `GET` | `/api/products/wholesale/:slug` | Wholesale product details | JWT | `WHOLESALE_CUSTOMER`, `ADMIN` |
| `POST` | `/api/products/wholesale/validate-cart` | Validate MOQ & variant stock | JWT | `WHOLESALE_CUSTOMER`, `ADMIN` |

### Categories (`/api/categories` — `category.routes.js`)
| HTTP Method | Endpoint | Purpose | Auth | Role |
|---|---|---|---|---|
| `GET` | `/api/categories` | Public active categories (cached) | Public | Any |
| `GET` | `/api/categories/:slug` | Category landing page details | Public | Any |

### Wholesale (`/api/wholesale` — `wholesale.routes.js`)
| HTTP Method | Endpoint | Purpose | Auth | Role |
|---|---|---|---|---|
| `GET` | `/api/wholesale/banners` | Wholesale portal banners | JWT | Authenticated |
| `GET` | `/api/wholesale/categories` | Wholesale-visible categories | JWT | Authenticated |
| `GET` | `/api/wholesale/status` | Application approval status | JWT | Authenticated |
| `GET` | `/api/wholesale/my-application` | Current user's wholesale application | JWT | Authenticated |
| `POST` | `/api/wholesale/apply` | Submit/re-submit wholesale application | JWT | Authenticated |

### Orders (`/api/orders` — `order.routes.js`)
| HTTP Method | Endpoint | Purpose | Auth | Role |
|---|---|---|---|---|
| `POST` | `/api/orders/track` | Public order tracking lookup | Public | Any |
| `GET` | `/api/orders/available-coupons` | List applicable active coupons | JWT | Authenticated |
| `POST` | `/api/orders/validate-coupon` | Validate coupon & compute discount | JWT | Authenticated |
| `POST` | `/api/orders` | Create Retail or Wholesale order (atomic) | JWT | Authenticated |
| `GET` | `/api/orders/my-orders` | Customer's order history | JWT | Authenticated |
| `GET` | `/api/orders/my-orders/:id` | Single order details (owner-scoped) | JWT | Authenticated |
| `GET` | `/api/orders/:id/tracking` | Courier tracking info | JWT | Authenticated |
| `GET` | `/api/orders/:id` | Single order alias | JWT | Authenticated |

### Stock Reservations (`/api/reservations` — `reservation.routes.js`)
| HTTP Method | Endpoint | Purpose | Auth | Role |
|---|---|---|---|---|
| `GET` | `/api/reservations` | Fetch active/expired reservations | Optional JWT | Guest / Authenticated |
| `POST` | `/api/reservations` | Atomically reserve variant stock | Optional JWT | Guest / Authenticated |
| `POST` | `/api/reservations/merge` | Merge guest reservations on login | JWT | Authenticated |
| `PATCH` | `/api/reservations/:variantId` | Update reserved quantity | Optional JWT | Guest / Authenticated |
| `DELETE` | `/api/reservations/:variantId` | Release reservation | Optional JWT | Guest / Authenticated |

### Admin (`/api/admin` — `admin.routes.js`, all protected by `protect + adminOnly`)
- **Dashboard & Search:** `GET /dashboard-stats`, `GET /search`, `GET /audit-logs`, `GET /newsletter`.
- **Media Uploads:** `POST /uploads/signatures`, `POST /uploads/products`, `POST /uploads/categories`, `POST /uploads/banners`.
- **Products:** `GET/POST /products`, `GET/PUT/DELETE /products/:id`.
- **Categories:** `GET/POST /categories`, `PUT/DELETE /categories/:id`.
- **Customers & Wholesale:** `GET /customers`, `GET/PATCH /customers/:id`, `PATCH /customers/:id/status`, `GET /wholesale-customers`, `PATCH /wholesale-customers/:id/revoke`, `GET /wholesale-applications`, `GET /wholesale-applications/:id`, `PATCH /wholesale-applications/:id/approve`, `PATCH /wholesale-applications/:id/reject`.
- **Admins:** `GET/POST /admins`, `PATCH /admins/:id/status`.
- **Orders & Couriers:** `GET /orders`, `GET /orders/:id`, `PATCH /orders/:id/status`, `PATCH /orders/:id/delivery`, `GET/POST /orders/:id/shipments`, `POST /shipments/:shipmentId/sync`, `GET /courier/settings`, `PUT /courier/settings/:provider`, `POST /courier/settings/:provider/test`.
- **Inventory & Analytics:** `GET /inventory`, `POST /inventory/adjust`, `GET /inventory/history`, `GET /analytics/overview`, `GET /analytics/export/:reportType`.
- **Settings, Email & CMS:** `GET/PUT /settings`, `GET/PUT /email-settings`, `GET/POST /banners`, `PATCH /banners/reorder`, `PUT/DELETE /banners/:id`, `GET/POST /footer-links`, `PATCH /footer-links/reorder`, `POST /footer-links/restore-defaults`, `PUT/DELETE /footer-links/:id`, `GET /page-contents`, `PUT /page-contents/:slug`.
- **Engagement & Coupons:** `GET /reviews`, `PATCH /reviews/:id/moderate`, `GET /returns`, `PATCH /returns/:id`, `GET /support`, `PATCH /support/:id`, `GET/POST /coupons`, `PATCH/DELETE /coupons/:id`.
- **Legacy Finance Overview:** `GET /finance` (**`superAdminOnly`**).

### Business Finance (`/api/admin/business-finance` — `businessFinance.routes.js`, ALL `superAdminOnly`)
`GET /overview`, `GET /export/:reportType`, CRUD on `/investments`, `/expenses`, `/procurements`, and `/cash-entries` (list, create, delete).

### Reviews, Wishlist, Returns, Support, Chat, Storefront, Courier, Notifications
- **Reviews (`/api/reviews`):** `GET /product/:productId`, `POST /:id/helpful` (optional), `POST /uploads`, `GET /my`, `POST /`, `PATCH/DELETE /:id`.
- **Wishlist (`/api/wishlist`):** `GET /`, `POST /`, `POST /merge`, `DELETE /:productId`.
- **Returns (`/api/returns`):** `POST /uploads`, `GET /my`, `POST /`.
- **Support Tickets (`/api/support`):** `POST /` (optional JWT), `GET /my` (JWT).
- **Support Chat (`/api/support-chat`):** `GET /my-conversation`, `GET /conversations` (`adminOnly`), `GET /unread-summary` (`adminOnly`), `GET /staff` (`adminOnly`), `PATCH /staff/:staffId/permission` (`superAdminOnly`), `GET/POST /conversations/:id/messages`, `POST /conversations/:id/read`, `POST /conversations/:id/attachments`, `POST /conversations/:id/claim` (`adminOnly`), `PATCH /conversations/:id/assign` (`superAdminOnly`), `PATCH /conversations/:id/status` (`adminOnly`).
- **Storefront (`/api/storefront`):** `GET /config`, `GET /banners`, `GET /footer-links`, `GET /pages/:slug`, `POST /newsletter/subscribe`.
- **Courier Webhooks (`/api/courier`):** `POST /webhooks/:provider`.
- **Notifications (`/api/notifications` — legacy, unused by UI):** `GET /`, `PATCH /:id/read`, `PATCH /read-all`.

---

## 8. Authentication and Security

- **JWT & Password Hashing:** Stateless Bearer JWT tokens (`jsonwebtoken`) + salted `bcryptjs` hashing.
- **CORS (`backend/src/app.js`):** Configured **before** all routes and auth middleware. Allows `https://clothmart.app`, `https://www.clothmart.app`, `https://clothmartshop.vercel.app`, localhost/127.0.0.1 dev origins, and `CLIENT_URL` env origins. Preflight `OPTIONS *` returns `204` with `credentials: true`.
- **Rate Limiting:** `otpRequestLimiter` (10 / 15m), `otpVerifyLimiter` (25 / 15m), and `chatMessageLimiter` (60 / 1m) via `rateLimitMiddleware.js`. *(Note: in-memory limiter; Redis recommended for multi-instance serverless scaling.)*
- **Input Validation & Sanitization:** `express-validator` schemas in `backend/src/validators/` + `sanitizeRichHtml` in `footerContent.service.js`.
- **Server-Side Integrity:** Product prices, MOQ, coupon validity/limits, stock availability (`FOR UPDATE` row locks), and delivery charges (`৳70` / `৳120`) are always calculated and verified on the server.
- **Strict Cart Isolation:** `CartContext.jsx` scopes localStorage keys by `user:<id>` or rotated `guest:<sessionKey>`, clears active cart on logout/401, and guards async responses with a generation ref (`syncGenRef`).
- **Secret Protection:** Real passwords, JWT secrets, SMTP credentials, Cloudinary keys, and courier keys are read exclusively from `.env` and never exposed to frontend bundles or API responses.

---

## 9. Order, Payment, and Delivery System

### Payment Status (Explicit Verification)
- **Cash on Delivery (`CASH_ON_DELIVERY`):** `IMPLEMENTED`.
- **Online Payment Gateways (SSLCommerz, Stripe, bKash, Nagad):** `NOT IMPLEMENTED`. Zero integration code exists in the repository.
- **Dedicated `paymentStatus` Column on `Order`:** `NOT IMPLEMENTED`. Payment method is stored, while a separate `UNPAID`/`PAID`/`PARTIALLY_REFUNDED`/`REFUNDED` DB column is a planned enhancement.

### Delivery Charge Calculation (`IMPLEMENTED`)
Calculated authoritatively in `backend/src/services/order.service.js` (`resolveDeliveryCharge`) and mirrored in `frontend/src/utils/orderPricing.js`:
- **Inside Dhaka:** **`৳70`**
- **Outside Dhaka:** **`৳120`**
- **Formula:** `Final Total = Subtotal - Discount + Delivery Charge`
- Immutable snapshots (`deliveryZone`, `deliveryZoneLabel`, `deliveryCharge`, `itemsSubtotal`, `discountAmount`, `couponCode`) are stored inside `order.shippingAddress` (JSON). Historical orders are never recalculated.

### 3-Step Order Lifecycle (`IMPLEMENTED`)
1. **Step 1 (`PENDING`):** *We call to confirm* — "We check the order and your address with you."
2. **Step 2 (`CONFIRMED` / legacy `PROCESSING` / `SHIPPED`):** *We pack and ship* — "Once confirmed, it goes to the courier."
3. **Step 3 (`DELIVERED`):** *Delivered, you pay* — "1-2 days inside Dhaka city. Cash on delivery."
4. **Separate Terminal Status (`CANCELLED`):** *Order Cancelled* — requires Admin cancellation reason; restores unshipped variant stock atomically once.

---

## 10. Email and Real-Time Communication

### Email System (`backend/src/services/email/`)
- **Transport:** Nodemailer SMTP (`email.service.js`) with branded templates (`emailTemplates.js`).
- **Auth & Security Emails:** Welcome email, OTP password reset email, password change security alert, and new/unusual device login alert (`UserLoginDevice`).
- **Admin-Controlled Transactional Policies (`StoreSetting` key `email_notification_settings`):**
  - *Orders:* `orderConfirmation`, `orderProcessing`, `orderConfirmed`, `orderCancelled`.
  - *Payments:* `paymentReceived`, `paymentFailed`, `paymentRefunded`, `paymentStatusUpdated` *(default `false`)*.
  - *Delivery:* `orderShipped`, `outForDelivery`, `deliveryCompleted`, `deliveryFailed`, `trackingUpdated`.
- **Deduplication:** 2-minute bounded in-memory dedupe map (`recentEvents`). *(Non-blocking: SMTP failures never break order/auth operations.)*

### Real-Time Live Support Chat (`Socket.IO`)
- **Backend:** `backend/src/realtime/` + `backend/src/services/supportChat.service.js`.
- **Frontend:** `LiveChatWidget.jsx` (customers, with image preview before sending) and `AdminSupportChatPage.jsx` (multi-admin shared inbox).
- **Features:** Conversation claiming, Super Admin assignment/reassignment, staff permission gating (`canAccessSupportChat`), typing indicators, online presence, read receipts, and Cloudinary image attachments.

---

## 11. Frontend Structure

```text
frontend/src/
├── App.jsx / main.jsx / index.css
├── assets/clothmart-logo.png
├── components/common/
│   ├── Alert.jsx, AuthResetCard.jsx, Badge.jsx, Button.jsx, ClothMartLogo.jsx
│   ├── Footer.jsx (Company + Policy & Support, centered copyright, tel:01516520790)
│   ├── GoogleSignInButton.jsx, ImageUploadField.jsx, Input.jsx, LiveSearchBar.jsx
│   ├── LiveChatWidget.jsx, Loader.jsx (incl. BrandTextLoader), Modal.jsx (Portal, 90dvh, lg:50vw)
│   ├── MobileBottomNav.jsx (Square, flush bottom-0), MobileMenuDrawer.jsx, Navbar.jsx
│   ├── OrderProgressTracker.jsx, ProtectedRoute.jsx, RevealSection.jsx
│   ├── ScrollNavigationButtons.jsx, ShipmentTrackingCard.jsx, UniversalImageEditor.jsx
│   ├── WhatsAppSupportWidget.jsx
│   └── NotificationDropdown.jsx (legacy, unused)
├── context/ (AuthContext.jsx, CartContext.jsx, WishlistContext.jsx)
├── hooks/ (useLocalStorage.js)
├── layouts/ (PublicLayout.jsx, AdminLayout.jsx)
├── pages/
│   ├── auth/ (Login, Register, ForgotPassword, VerifyOtp, ResetPassword)
│   └── public/ (ContactSupport, InfoPolicyPages, Unauthorized)
├── routes/index.jsx (React.lazy code splitting; CartPage eager)
├── services/ (api.js, authApi.js, orderService.js, reservationService.js, storefrontService.js, supportChatService.js)
├── utils/ (formatters.js, orderPricing.js, orderReceipt.js, orderWorkflow.js, productImage.js)
└── features/ (admin/, cart/, checkout/, customer/, products/, retail/, wholesale/)
```

---

## 12. Deployment and Environment Configuration

- **Frontend (Vercel):** `https://www.clothmart.app/` with `frontend/vercel.json` SPA rewrite (`/(.*) -> /index.html`).
- **Backend (Vercel):** Express API with production CORS allowing `clothmart.app` and `www.clothmart.app`.
- **Environment Variable Names Only (from `.env.example` & `adminMiddleware.js` — no values exposed):**
  - *Backend:* `PORT`, `NODE_ENV`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL`, `BACKEND_PUBLIC_URL`, `EMAIL_LOGO_URL`, `GOOGLE_CLIENT_ID`, `OTP_HMAC_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `COURIER_ENCRYPTION_KEY`, `STEADFAST_ENV`, `STEADFAST_API_KEY`, `STEADFAST_SECRET_KEY`, `STEADFAST_WEBHOOK_TOKEN`, `PATHAO_ENV`, `PATHAO_CLIENT_ID`, `PATHAO_CLIENT_SECRET`, `PATHAO_USERNAME`, `PATHAO_PASSWORD`, `PATHAO_STORE_ID`, `PATHAO_WEBHOOK_SECRET`, `SUPER_ADMIN_EMAIL` / `ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` / `ADMIN_PASSWORD`.
  - *Frontend:* `VITE_API_BASE_URL`, `VITE_APP_NAME`, `VITE_GOOGLE_CLIENT_ID`.

### Local Development Commands
```bash
# Backend
cd backend && npm install && npm run db:generate && npm run dev

# Frontend
cd frontend && npm install && npm run dev

# Production Frontend Build
cd frontend && npm run build
```

---

## 13. Testing and Performance

### Existing Test Scripts
- **Backend (`backend/tests/` — 26 scripts):** Including `run-all-tests.js` (`npm run test:backend`), `auth.test.js`, `googleAuth.test.js`, `retail.test.js`, `wholesale.test.js`, `orders-inventory-analytics.test.js`, `courier.test.js`, `cloudinaryUpload.test.js`, `categoryVisibility.test.js`, `productVisibilityAndDelete.test.js`, `envSuperAdminAuth.test.js`, `emailAndOtpReset.test.js`, `universalForgotPasswordAudit.test.js`, and `wholesaleEmailNotifications.test.js`.
- **Frontend (`frontend/tests/`):** `cloudinaryDirectUpload.test.js` (`npm run test:images`).

### Verified Checks Performed in Recent Sessions
- **Frontend Production Build (`vite build`):** `PASSED` (`exit code 0`, `2,548 modules transformed`, main bundle `index-DbrcMFlq.js`: `383.63 kB` raw / `114.93 kB` gzipped; `jsPDF` chunks lazy-loaded).
- **Frontend Linter (`oxlint`):** `PASSED` (`0 errors`, `154 warnings` across `126 files`).
- **Backend Syntax Checks (`node --check`):** `PASSED` on modified services (`reservation.service.js`, `order.service.js`, `admin.service.js`).
- **Backend Full Integration Suite (`run-all-tests.js`):** *Not executed during this documentation-only pass.*
- **Live Interactive Browser E2E:** *Requires Manual Verification* (automated Chrome DevTools is inactive in this environment).

### Key Performance Optimizations
- Route-level `React.lazy()` code splitting (Admin, Wholesale, Auth, policies), eager `CartPage` for instant opening, dynamic `jsPDF` import.
- Optimistic UI updates in `CartContext.jsx` with rollback and in-flight deduplication; parallel DB reads + skipped duplicate expire `UPDATE` in `reservation.service.js`.
- 60-second in-memory stale-while-revalidate caches in `RetailShopPage.jsx` and `WholesaleShopPage.jsx` (Wholesale cleared on login/logout).

---

## 14. Current Implementation Status and Future Roadmap

| Status | Items |
|---|---|
| **Implemented** | Retail & Wholesale storefronts, JWT + Google OAuth + OTP reset, optimistic user-isolated carts, product/category CRUD with visibility flags, `UniversalImageEditor`, 3-step order workflow + cancellation, `৳70`/`৳120` delivery charges, PDF receipts, Steadfast & Pathao courier integration, Socket.IO multi-admin live chat, SMTP transactional emails, dynamic Footer & CMS, `.env`-locked Super Admin Business Finance module, analytics/CSV export, audit logs. |
| **Partially Implemented** | Legacy backend notification API & `createNotification(...)` writes remain on disk even though the notification bell/dropdown UI was removed. |
| **Not Implemented** | Online payment gateways (SSLCommerz / Stripe / bKash / Nagad); dedicated `Order.paymentStatus` & refund ledger table. |
| **Requires Manual Verification** | Live production browser verification of latest Checkout, PDF receipt, `50vw` modal, Footer, flush square MobileBottomNav, 3-step Order Workflow, and Vercel redeployment sync. |
| **Future Improvements** | Integrate SSLCommerz/bKash/Nagad, add `paymentStatus` & refund tracking, embed Unicode Bengali font (Noto Sans Bengali) in `jsPDF` receipts for native `৳` glyph rendering, replace in-memory rate limiting & email dedupe with Redis/Upstash for multi-instance serverless scaling, add Playwright E2E CI tests, and clean up unused legacy notification files + `oxlint` warnings. |
