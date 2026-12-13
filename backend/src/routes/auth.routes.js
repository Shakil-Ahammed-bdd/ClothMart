// backend/src/routes/auth.routes.js
// All /api/auth/* routes are defined here.

import { Router }              from 'express';
import * as authCtrl           from '../controllers/auth.controller.js';
import { protect }             from '../middlewares/authMiddleware.js';
import { adminOnly }           from '../middlewares/adminMiddleware.js';
import { handleAvatarImageUpload } from '../middlewares/uploadMiddleware.js';
import {
  registerValidator,
  loginValidator,
  changePasswordValidator,
  updateProfileValidator,
  createAdminValidator,
} from '../validators/auth.validator.js';

const router = Router();

// ── Public routes (no JWT required) ──────────────────────────
router.post('/register', registerValidator, authCtrl.register);
router.post('/login',    loginValidator,    authCtrl.login);

// ── Protected routes (JWT required) ──────────────────────────
router.get   ('/me',              protect,                                     authCtrl.getProfile);
router.patch ('/profile',         protect, updateProfileValidator,             authCtrl.updateProfile);
router.post  ('/avatar',          protect, handleAvatarImageUpload,            authCtrl.uploadAvatar);
router.patch ('/change-password', protect, changePasswordValidator,            authCtrl.changePassword);
router.delete('/account',         protect,                                     authCtrl.deleteAccount);
router.get   ('/addresses',       protect,                                     authCtrl.getAddresses);
router.post  ('/addresses',       protect,                                     authCtrl.createAddress);
router.patch ('/addresses/:id',   protect,                                     authCtrl.updateAddress);
router.delete('/addresses/:id',   protect,                                     authCtrl.deleteAddress);

// ── Admin-only routes ─────────────────────────────────────────
// Only an existing ADMIN can create another admin.
// Regular users and wholesale customers are blocked by adminOnly middleware.
router.post('/admin/create', protect, adminOnly, createAdminValidator, authCtrl.createAdmin);

export default router;
