// backend/src/routes/category.routes.js
// Category API routes.

import { Router } from 'express';
import * as categoryCtrl from '../controllers/category.controller.js';

const router = Router();
const setPublicCache = (_req, res, next) => {
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
  next();
};

// Public: list all active categories
router.get('/', setPublicCache, categoryCtrl.getCategories);

// Public: get single active category by slug for landing pages
router.get('/:slug', setPublicCache, categoryCtrl.getCategoryBySlug);

export default router;
