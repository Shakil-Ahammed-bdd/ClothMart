# ClothMart — YUSHA Reference Feature Gap Analysis

**Date:** 2026-12-11  
**Reference Site:** `https://yusha.com.bd/` (publicly accessible storefront, About Us, FAQ, Return Policy UX patterns)  
**Target Project:** `E:\12 semester\SD-03\project\clothmart`

---

## 1. Reference UX Patterns Observed (Publicly Accessible Pages)
- **Navigation & Storefront Structure:** Announcement bar + sticky header with search, category navigation, account, wishlist, and cart; hero banner + curated sections (New Arrivals, Best Sellers, Discount/Offers, Popular Categories) + trust bar + structured footer.
- **Product Discovery & Details:** Dedicated Product Details Page (`/shop/retail/:slug`) with image gallery & zoom preview, variant availability, size guide, Buy Now + Add to Cart + Wishlist, related products, shipping/exchange info, and **Customer Reviews & Ratings** (average rating, 5-star breakdown, verified purchase badge, review images, sorting/filtering).
- **Customer Account & Post-Purchase:** Dedicated Track Order page (order timeline + courier/tracking), Wishlist page, Address Book & Profile editing, Return/Exchange Request workflow, FAQ, Shipping/Return/Exchange/Terms/Privacy pages, Contact & Support Tickets, and Newsletter subscription.
- **Note on Reference App (`com.yusha.app`):** Mobile app store listing was not installed/inspected beyond public web UX patterns; native mobile app is out of scope for this web upgrade.

---

## 2. Feature Gap Analysis (ClothMart Current vs Target)

| Area | Current ClothMart State | Gap / What Needs Upgrade |
|---|---|---|
| **Homepage & Storefront UX** | `RetailShopPage.jsx` shows a single hero + product grid + Quick View modal. | Add promotional announcement bar, header search/wishlist/track-order links, curated sections (Featured, New Arrivals, Discounts/Offers, Popular Categories, Recently Viewed), newsletter signup, and trust strip — powered by live PostgreSQL products. |
| **Retail Product Details Page** | Wholesale has `WholesaleProductDetailsPage.jsx`; Retail only had a Quick View modal. | Add dedicated `/shop/retail/:slug` page with gallery + zoom preview, size/color matrix, stock indicator, size guide modal, **Buy Now**, **Add to Cart**, **Wishlist**, shipping/exchange info, related products, and **Customer Reviews & Ratings**. |
| **Customer Reviews & Ratings** | Not implemented (`0` models/routes). | Add `Review` Prisma model, backend CRUD + Admin moderation + image upload (`POST /api/reviews/uploads`), verified purchase detection from `orders`, rating distribution, sort/filter, and full UI on both Retail & Wholesale PDPs + Admin Reviews page. |
| **Wishlist** | Not implemented. | Add `WishlistItem` Prisma model + `/api/wishlist` (with guest `localStorage` + login merge) and `/wishlist` page with heart toggle on product cards & PDPs. |
| **Buy Now Flow** | Only `Add to Cart` existed. | Add `Buy Now` button on PDPs that reserves the selected variant via `/api/reservations`, adds to cart, and navigates directly to `/checkout`. |
| **Checkout Flow** | Single-form `CheckoutPage.jsx` with `street`, `city`, `postalCode`. | Upgrade with Bangladesh Division / District / City-Area / Detailed Address fields, clear step indicator, configurable delivery estimate, and strict COD-only honest payment UI (no fake bKash gateway). |
| **Customer Account & Address Book** | `CustomerDashboard.jsx` had 3 quick links only; `Address` model existed in Prisma without CRUD UI. | Upgrade `/dashboard` with Profile edit, Address Book CRUD (`/api/auth/addresses`), Order History, Track Order, Wishlist, Notifications, Support Tickets, Return/Exchange requests, and Password change. |
| **Track Order** | Customers could only open `/orders` modal when logged in. | Add dedicated `/track-order` page (live timeline: Order Placed -> Confirmed -> Processing -> Packed -> Shipped -> Out for Delivery -> Delivered / Cancelled, courier & tracking number, status history) with authenticated order selector + secure order-ref + phone/email verification for guests. |
| **Policy, FAQ & Support** | Missing dedicated policy/FAQ/contact/return pages. | Add ClothMart-specific `/about`, `/faq`, `/shipping-policy`, `/return-policy`, `/exchange-policy`, `/terms`, `/privacy`, `/contact`, `/returns` (customer return/exchange request with optional image upload), plus `/admin/returns`, `/admin/support`, `/admin/promotions`, `/admin/reviews`. |
| **Newsletter & Promotions** | Not implemented. | Add `NewsletterSubscriber` model + `/api/newsletter` + footer/homepage signup + Admin Newsletter & Promotions management. |
| **Wholesale Portal** | Functional `WholesaleShopPage.jsx` & `WholesaleProductDetailsPage.jsx`. | Preserve all wholesale RBAC, MOQ, and pricing rules; integrate Customer Reviews & Wishlist cleanly on `WholesaleProductDetailsPage.jsx`. |
