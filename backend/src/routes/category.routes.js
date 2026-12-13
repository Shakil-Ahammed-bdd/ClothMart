// backend/src/routes/category.routes.js
// Category API routes.

import { Router } from 'express';
import * as categoryCtrl from '../controllers/category.controller.js';

const router = Router();

// Public: list all active categories
router.get('/', categoryCtrl.getCategories);

// Public: get single active category by slug for landing pages
router.get('/:slug', categoryCtrl.getCategoryBySlug);

export default router;
