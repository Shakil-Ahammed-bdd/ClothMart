// backend/src/routes/admin.routes.js
// Admin-only management endpoints. Protected by protect and adminOnly middlewares.

import { Router } from 'express';
import * as adminCtrl from '../controllers/admin.controller.js';
import * as courierCtrl from '../controllers/courier.controller.js';
import * as preOrderCtrl from '../controllers/preOrder.controller.js';
import { protect } from '../middlewares/authMiddleware.js';
import { adminOnly, superAdminOnly } from '../middlewares/adminMiddleware.js';
import {
  handleProductImageUpload,
  handleCategoryImageUpload,
  handleBannerImageUpload,
} from '../middlewares/uploadMiddleware.js';
import { rejectApplicationValidator } from '../validators/wholesale.validator.js';
import {
  createProductValidator,
  updateProductValidator,
  createCategoryValidator,
  updateCategoryValidator,
  createAdminValidator,
} from '../validators/admin.validator.js';

const router = Router();

// Enforce auth and ADMIN role for all routes in this router
router.use(protect, adminOnly);

// ── 1. Dashboard Metrics ──────────────────────────────────────
router.get('/dashboard-stats', adminCtrl.getDashboardStats);

// ── 2. Product Management & Image Uploads ─────────────────────
router.post('/uploads/signatures', adminCtrl.createImageUploadSignatures);
router.post('/uploads/products', handleProductImageUpload, adminCtrl.uploadProductImages);
router.post('/uploads/categories', handleCategoryImageUpload, adminCtrl.uploadCategoryImage);
router.post('/uploads/banners', handleBannerImageUpload, adminCtrl.uploadBannerImage);
router.get('/products', adminCtrl.getProducts);
router.get('/products/:id', adminCtrl.getProductById);
router.post('/products', createProductValidator, adminCtrl.createProduct);
router.put('/products/:id', updateProductValidator, adminCtrl.updateProduct);
router.delete('/products/:id', adminCtrl.deleteProduct);

// ── 3. Category Management ────────────────────────────────────
router.get('/categories', adminCtrl.getCategories);
router.post('/categories', createCategoryValidator, adminCtrl.createCategory);
router.put('/categories/:id', updateCategoryValidator, adminCtrl.updateCategory);
router.delete('/categories/:id', adminCtrl.deleteCategory);

// ── 4. Customer Management ────────────────────────────────────
router.get('/customers', adminCtrl.getCustomers);
router.get('/customers/:id', adminCtrl.getCustomerById);
router.patch('/customers/:id', adminCtrl.updateCustomerProfile);
router.patch('/customers/:id/status', adminCtrl.toggleUserStatus);

// ── 5. Wholesale Customers & Applications ─────────────────────
router.get('/wholesale-customers', adminCtrl.getWholesaleCustomers);
router.patch('/wholesale-customers/:id/revoke', adminCtrl.revokeWholesaleAccess);
router.get('/wholesale-applications', adminCtrl.getWholesaleApplications);
router.get('/wholesale-applications/:id', adminCtrl.getWholesaleApplicationById);
router.patch('/wholesale-applications/:id/approve', adminCtrl.approveWholesaleApplication);
router.patch(
  '/wholesale-applications/:id/reject',
  rejectApplicationValidator,
  adminCtrl.rejectWholesaleApplication
);

// ── 6. Admin Management ───────────────────────────────────────
router.get('/admins', adminCtrl.getAdmins);
router.post('/admins', createAdminValidator, adminCtrl.createAdminUser);
router.patch('/admins/:id/status', adminCtrl.toggleUserStatus);

// ── 7. Orders & Delivery Management ───────────────────────────
router.get('/pre-orders', preOrderCtrl.getAdminPreOrdersOverview);
router.patch('/pre-orders/orders/:id', preOrderCtrl.updatePreOrderOrder);
router.get('/orders', adminCtrl.getOrders);
router.get('/orders/:id', adminCtrl.getOrderById);
router.patch('/orders/:id/status', adminCtrl.updateOrderStatus);
router.patch('/orders/:id/delivery', adminCtrl.updateDeliveryStatus);
router.get('/orders/:id/shipments', courierCtrl.getOrderShipments);
router.post('/orders/:id/shipments', courierCtrl.createOrderShipment);
router.post('/shipments/:shipmentId/sync', courierCtrl.syncShipmentStatus);

// ── 8. Inventory Management ───────────────────────────────────
router.get('/inventory', adminCtrl.getInventory);
router.post('/inventory/adjust', adminCtrl.adjustStock);
router.get('/inventory/history', adminCtrl.getAdjustmentHistory);

// ── 9. Analytics & Reports ────────────────────────────────────
router.get('/analytics/overview', adminCtrl.getAnalyticsOverview);
router.get('/analytics/export/:reportType', adminCtrl.exportReportCSV);

// ── 10. Store Settings & Portal Banners ─────────────────────────
router.get('/settings', adminCtrl.getSettings);
router.put('/settings', adminCtrl.updateSettings);
router.get('/email-settings', adminCtrl.getEmailNotificationSettings);
router.put('/email-settings', adminCtrl.updateEmailNotificationSettings);
router.get('/courier/settings', courierCtrl.getCourierSettings);
router.put('/courier/settings/:provider', courierCtrl.updateCourierSettings);
router.post('/courier/settings/:provider/test', courierCtrl.testCourierConnection);
router.get('/banners', adminCtrl.getBanners);
router.post('/banners', adminCtrl.createBanner);
router.patch('/banners/reorder', adminCtrl.reorderBanners);
router.put('/banners/:id', adminCtrl.updateBanner);
router.delete('/banners/:id', adminCtrl.deleteBanner);

// ── 11. Reviews, Returns, Support & Newsletter ────────────────
router.get('/reviews', adminCtrl.getReviews);
router.patch('/reviews/:id/moderate', adminCtrl.moderateReview);
router.get('/returns', adminCtrl.getReturnRequests);
router.patch('/returns/:id', adminCtrl.updateReturnRequest);
router.get('/support', adminCtrl.getSupportTickets);
router.patch('/support/:id', adminCtrl.updateSupportTicket);
router.get('/newsletter', adminCtrl.getNewsletterSubscribers);

// ── 12. Global Search, Coupons, Finance & Audit Logs ──────────
router.get('/search', adminCtrl.globalSearch);
router.get('/coupons', adminCtrl.getCoupons);
router.post('/coupons', adminCtrl.createCoupon);
router.patch('/coupons/:id', adminCtrl.updateCoupon);
router.delete('/coupons/:id', adminCtrl.deleteCoupon);
router.get('/finance', superAdminOnly, adminCtrl.getFinanceOverview);
router.get('/audit-logs', adminCtrl.getAuditLogs);

// ── 13. Footer Links & Website Page Content CMS ───────────────
router.get('/footer-links', adminCtrl.listFooterLinks);
router.post('/footer-links', adminCtrl.createFooterLink);
router.patch('/footer-links/reorder', adminCtrl.reorderFooterLinks);
router.post('/footer-links/restore-defaults', adminCtrl.restoreDefaultFooterLinks);
router.put('/footer-links/:id', adminCtrl.updateFooterLink);
router.delete('/footer-links/:id', adminCtrl.deleteFooterLink);
router.get('/page-contents', adminCtrl.listPageContents);
router.put('/page-contents/:slug', adminCtrl.upsertPageContent);

export default router;
