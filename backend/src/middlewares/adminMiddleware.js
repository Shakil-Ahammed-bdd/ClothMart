// backend/src/middlewares/adminMiddleware.js
// Role-based access control (RBAC) middleware.
// Always use AFTER protect middleware.

import { sendError } from '../utils/apiResponse.js';

/**
 * adminOnly – allow ADMIN role only.
 *
 * Usage:  router.delete('/product/:id', protect, adminOnly, ctrl.delete)
 */
export const adminOnly = (req, res, next) => {
  if (req.user?.role !== 'ADMIN') {
    return sendError(
      res,
      'Access denied. This area is restricted to administrators.',
      403
    );
  }
  next();
};

const getConfiguredSuperAdminEmail = () =>
  String(process.env.SUPER_ADMIN_EMAIL || process.env.ADMIN_EMAIL || '')
    .trim()
    .toLowerCase();

const hasConfiguredSuperAdminPassword = () =>
  String(process.env.SUPER_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || '').trim().length > 0;

/**
 * Single source of truth for Finance / Super Admin ownership.
 * Strictly compares the authenticated user's email against the backend .env configuration.
 * Fails closed when env email or password is missing.
 * Database `isSuperAdmin` alone NEVER grants access.
 */
export const isEnvSuperAdmin = (user) => {
  if (!user || user.role !== 'ADMIN') return false;
  const configuredEmail = getConfiguredSuperAdminEmail();
  if (!configuredEmail || !hasConfiguredSuperAdminPassword()) return false;
  const userEmail = String(user.email || '').trim().toLowerCase();
  return Boolean(userEmail) && userEmail === configuredEmail;
};

/**
 * superAdminOnly – strictly allow the configured backend .env owner ONLY.
 * Regular Admins (even with DB isSuperAdmin=true), Staff, Wholesale, and Customers receive 403.
 */
export const superAdminOnly = (req, res, next) => {
  if (!isEnvSuperAdmin(req.user)) {
    return sendError(
      res,
      'Access denied. Business Finance & Investment is restricted to the configured Super Admin owner.',
      403
    );
  }
  next();
};

/**
 * wholesaleOrAdmin – allow WHOLESALE_CUSTOMER or ADMIN.
 * Used for endpoints that wholesale customers and admins share.
 */
export const wholesaleOrAdmin = (req, res, next) => {
  if (!['ADMIN', 'WHOLESALE_CUSTOMER'].includes(req.user?.role)) {
    return sendError(
      res,
      'Access denied. A wholesale account is required.',
      403
    );
  }
  if (
    req.user.role === 'WHOLESALE_CUSTOMER' &&
    req.user.wholesaleStatus &&
    req.user.wholesaleStatus !== 'APPROVED'
  ) {
    return sendError(
      res,
      'Wholesale access is not active. Your wholesale application is currently ' +
        req.user.wholesaleStatus.toLowerCase() +
        '.',
      403
    );
  }
  next();
};

/**
 * customerOrAdmin – allow CUSTOMER or ADMIN.
 */
export const customerOrAdmin = (req, res, next) => {
  if (!['ADMIN', 'CUSTOMER'].includes(req.user?.role)) {
    return sendError(res, 'Access denied.', 403);
  }
  next();
};

/**
 * ownerOrAdmin – allow the resource owner or an admin.
 * Pass the userId param name that holds the target user's ID.
 *
 * Usage:  router.get('/orders/:userId', protect, ownerOrAdmin('userId'), ctrl.list)
 */
export const ownerOrAdmin = (paramName = 'userId') => (req, res, next) => {
  const targetId = parseInt(req.params[paramName], 10);
  const isOwner  = req.user?.id === targetId;
  const isAdmin  = req.user?.role === 'ADMIN';

  if (!isOwner && !isAdmin) {
    return sendError(res, 'Access denied. You can only access your own resources.', 403);
  }
  next();
};
