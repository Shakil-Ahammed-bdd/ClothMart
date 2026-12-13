// backend/src/routes/wholesale.routes.js
// Wholesale Application & Status routes for authenticated customers.

import { Router } from 'express';
import * as wholesaleCtrl from '../controllers/wholesale.controller.js';
import { getPublicBanners } from '../services/banner.service.js';
import prisma from '../config/prismaClient.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { protect } from '../middlewares/authMiddleware.js';
import { applyWholesaleValidator } from '../validators/wholesale.validator.js';

const router = Router();

// Protected: All routes require an authenticated user
router.use(protect);

// Protected active Wholesale banners (only for approved wholesale customers or Admin)
router.get('/banners', async (req, res, next) => {
  try {
    const allowed =
      req.user.role === 'ADMIN' ||
      (req.user.role === 'WHOLESALE_CUSTOMER' && req.user.wholesaleStatus === 'APPROVED');
    if (!allowed) {
      return sendError(res, 'Approved wholesale access required.', 403);
    }
    const banners = await getPublicBanners('WHOLESALE');
    return sendSuccess(res, banners, 'Wholesale banners retrieved');
  } catch (err) {
    next(err);
  }
});

// Protected active Wholesale categories (only categories with wholesale-eligible products)
router.get('/categories', async (req, res, next) => {
  try {
    const allowed =
      req.user.role === 'ADMIN' ||
      (req.user.role === 'WHOLESALE_CUSTOMER' && req.user.wholesaleStatus === 'APPROVED');
    if (!allowed) {
      return sendError(res, 'Approved wholesale access required.', 403);
    }
    const categories = await prisma.category.findMany({
      where: {
        isActive: true,
        products: { some: { isActive: true, wholesalePrice: { gt: 0 } } },
      },
      orderBy: { sortOrder: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        _count: {
          select: { products: { where: { isActive: true, wholesalePrice: { gt: 0 } } } },
        },
      },
    });
    return sendSuccess(
      res,
      categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        productCount: c._count?.products || 0,
      })),
      'Wholesale categories retrieved'
    );
  } catch (err) {
    next(err);
  }
});

// Current user's application status
router.get('/status', wholesaleCtrl.getWholesaleStatus);

// Current user's full application details
router.get('/my-application', wholesaleCtrl.getMyApplication);

// Submit or resubmit wholesale account application
router.post('/apply', applyWholesaleValidator, wholesaleCtrl.applyWholesale);

export default router;
