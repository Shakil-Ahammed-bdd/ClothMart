// backend/src/routes/product.routes.js
// Product API routes.

import { Router } from 'express';
import * as productCtrl from '../controllers/product.controller.js';
import { protect } from '../middlewares/authMiddleware.js';
import { wholesaleOrAdmin } from '../middlewares/adminMiddleware.js';

const router = Router();
const setShortPublicCache = (_req, res, next) => {
  res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
  next();
};

// ── Public Retail Product Endpoints ──────────────────────────
// Wholesale prices are NEVER exposed on retail routes
router.get('/retail', setShortPublicCache, productCtrl.getRetailProducts);
router.get('/retail/:slug', setShortPublicCache, productCtrl.getRetailProductBySlug);

// ── Protected Wholesale Product Endpoints ─────────────────────
// Strictly restricted: Requires JWT Authentication AND (WHOLESALE_CUSTOMER or ADMIN)
router.get('/wholesale', protect, wholesaleOrAdmin, productCtrl.getWholesaleProducts);
router.get('/wholesale/:slug', protect, wholesaleOrAdmin, productCtrl.getWholesaleProductBySlug);
router.post('/wholesale/validate-cart', protect, wholesaleOrAdmin, productCtrl.validateWholesaleCart);

export default router;
