// backend/src/routes/wholesale.routes.js
// Wholesale Application & Status routes for authenticated customers.

import { Router } from 'express';
import * as wholesaleCtrl from '../controllers/wholesale.controller.js';
import { getPublicBanners } from '../services/banner.service.js';
import prisma from '../config/prismaClient.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { protect } from '../middlewares/authMiddleware.js';
import { applyWholesaleValidator } from '../validators/wholesale.validator.js';
import { getCategoryVisibilityWhere, toWholesaleCategory } from '../utils/categoryVisibility.js';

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

// Protected categories are fetched independently from products, so empty categories remain visible.
export const createWholesaleCategoriesHandler = (categoryModel = prisma.category) => async (req, res, next) => {
  try {
    const allowed =
      req.user.role === 'ADMIN' ||
      (req.user.role === 'WHOLESALE_CUSTOMER' && req.user.wholesaleStatus === 'APPROVED');
    if (!allowed) {
      return sendError(res, 'Approved wholesale access required.', 403);
    }

    const categories = await categoryModel.findMany({
      where: getCategoryVisibilityWhere('WHOLESALE'),
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        slug: true,
        imageUrl: true,
        showInNav: true,
        sortOrder: true,
        showOnRetail: true,
        showOnWholesale: true,
        _count: {
          select: {
            products: {
              where: {
                isActive: true,
                showOnWholesale: true,
                wholesalePrice: { gt: 0 },
              },
            },
          },
        },
      },
    });
    return sendSuccess(
      res,
      categories
        .map(toWholesaleCategory)
        .filter((cat) => cat.productCount > 0),
      'Wholesale categories retrieved'
    );
  } catch (err) {
    next(err);
  }
};

router.get('/categories', createWholesaleCategoriesHandler());

// Current user's application status
router.get('/status', wholesaleCtrl.getWholesaleStatus);

// Current user's full application details
router.get('/my-application', wholesaleCtrl.getMyApplication);

// Submit or resubmit wholesale account application
router.post('/apply', applyWholesaleValidator, wholesaleCtrl.applyWholesale);

export default router;
