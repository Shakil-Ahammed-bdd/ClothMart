# ClothMart — End-to-End Test Report

**Date:** 2026-12-11  
**Browser:** Google Chrome `158.0.8127.108` (`--headless=new --remote-debugging-port=9222`)  
**Servers:** Backend `http://localhost:5000`, Frontend `http://localhost:5173`, PostgreSQL `clothmart_db`

---

## 1. Automated & Regression Test Results
- **Backend Automated Suites (`node tests/run-all-tests.js`):** **PASS** (`10/10` test suites passed on PostgreSQL).
- **Frontend Linter (`node node_modules/oxlint/bin/oxlint --quiet`):** **PASS** (`0` errors, `66` warnings across `81` files).
- **Frontend Production Build (`vite build`):** **PASS** (`✓ built in 4.86s`, 2271 modules).

## 2. Live API Integration Verification (New Features)
- `GET /api/storefront/config`: **PASS** (`200`)
- `POST /api/storefront/newsletter/subscribe`: **PASS** (`201`)
- `POST/GET/DELETE /api/wishlist`: **PASS** (`201`, `1` item, `200`)
- `POST/GET/DELETE /api/auth/addresses`: **PASS** (`201`, `1` address, `200`)
- `POST/PATCH/GET /api/reviews` + duplicate `409` + Admin `HIDDEN` moderation + `DELETE`: **PASS** (`201`, `verified=false`, `409`, `200`, `avg=4`, `visibleAfterHide=false`, `200`)
- `POST /api/support`: **PASS** (`201`)
- `POST /api/orders/track` (wrong contact rejected): **PASS** (`403`)

## 3. Real Chrome Browser E2E Results (`task-3201`)
- `1. Homepage Announcement, Nav & Product Links`: **PASS** (`hasPromo: true`, `hasTrackOrder: true`, `firstPdp: "/shop/retail/panjabi-8427"`)
- `2. Retail PDP, Reviews Section & Guest Wishlist`: **PASS** (`pdpOk: true`, `guestWlLen: 1`)
- `3. Buy Now Action & Reservation`: **PASS** (`buyNowRedirect: true`, `cartLen: 1`)
- `4. Wishlist, Track Order, Policy & Contact Pages`: **PASS** (all 8 routes rendered cleanly)
- `5. Admin Engagement & Storefront Settings Pages`: **PASS** (`engOk: true`, `setOk: true`)
- `6. Responsive PDP (375 / 768 / 1280)`: **PASS** (`m375: true`, `t768: true`, `d1280: true`)
- **Browser Console Errors:** `0`
- **Backend 5xx Network Errors:** `0`
- **Screenshot Evidence:** `ux-retail-pdp.png` (saved in artifact directory).
