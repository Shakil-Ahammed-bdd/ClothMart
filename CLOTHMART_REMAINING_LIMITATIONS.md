# ClothMart — Remaining Limitations

**Date:** 2026-12-11  
**Project Root:** `E:\12 semester\SD-03\project\clothmart`

1. **Online Payment Gateway:** Only Cash on Delivery (`CASH_ON_DELIVERY`) is active; bKash, Nagad, SSLCommerz, or Stripe payment processing is not integrated.
2. **Automated Email / SMS Sending:** Newsletter subscriptions, support ticket replies, and order updates are stored in PostgreSQL and surfaced via in-app notifications; an external SMTP/SMS provider (e.g. SendGrid/SSLWireless) is not configured.
3. **Local Disk Media Uploads:** Product, category, review, and return photos are saved to `backend/uploads/`. Production deployments on ephemeral filesystems will require Cloudinary or S3 storage.
4. **Native Mobile App:** Reference app `com.yusha.app` was outside the web scope; ClothMart is a responsive web application (PWA/native app not built).
5. **Frontend Lint Warnings:** `66` non-blocking `oxlint` warnings remain (`0` errors).
6. **Review Image Upload in Browser:** Review creation/editing/moderation/deletion were verified via API and PDP rendering was verified in Chrome; uploading a binary review photo through the Chrome file-picker input was not separately automated.
