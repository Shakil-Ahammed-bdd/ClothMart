// backend/src/routes/order.routes.js
// Customer order management and checkout endpoints.

import { Router } from 'express';
import * as orderCtrl from '../controllers/order.controller.js';
import * as courierCtrl from '../controllers/courier.controller.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = Router();

// Guest-safe tracking endpoint (requires matching orderId + email/phone)
router.post('/track', orderCtrl.trackOrder);

// All other order endpoints require authentication
router.use(protect);

// ── Checkout & Orders ──────────────────────────────────────────
router.get('/available-coupons', orderCtrl.getAvailableCoupons);
router.post('/validate-coupon', orderCtrl.validateCoupon);
router.post('/', orderCtrl.createOrder);
router.get('/my-orders', orderCtrl.getMyOrders);
router.get('/my-orders/:id', orderCtrl.getMyOrderById);
router.get('/:id/tracking', courierCtrl.getCustomerOrderTracking);
router.get('/:id', orderCtrl.getMyOrderById);

export default router;
