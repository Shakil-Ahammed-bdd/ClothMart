// frontend/src/features/wholesale/services/wholesaleService.js
// Frontend service for wholesale products, customer applications, and admin review.

import api from '../../../services/api.js';

/**
 * Fetch wholesale products (Protected: Requires WHOLESALE_CUSTOMER or ADMIN)
 */
export const getWholesaleProducts = async (params = {}) => {
  const response = await api.get('/products/wholesale', { params });
  return response.data;
};

/**
 * Fetch details of a single wholesale product by its slug
 */
export const getWholesaleProductBySlug = async (slug) => {
  const response = await api.get(`/products/wholesale/${slug}`);
  return response.data;
};

/**
 * Validate wholesale cart items on the backend (checks MOQ & variant stock)
 */
export const validateWholesaleCart = async (items) => {
  const response = await api.post('/products/wholesale/validate-cart', { items });
  return response.data;
};

/**
 * Get current user's wholesale application status & access permissions
 */
export const getWholesaleStatus = async () => {
  const response = await api.get('/wholesale/status');
  return response.data;
};

/**
 * Get active Wholesale Portal banners (protected: WHOLESALE_CUSTOMER / ADMIN)
 */
export const getWholesaleBanners = async () => {
  const response = await api.get('/wholesale/banners');
  return response.data;
};

/**
 * Get active Wholesale-eligible categories (protected: WHOLESALE_CUSTOMER / ADMIN)
 */
export const getWholesaleCategories = async () => {
  const response = await api.get('/wholesale/categories');
  return response.data;
};

/**
 * Get current user's complete application record
 */
export const getMyApplication = async () => {
  const response = await api.get('/wholesale/my-application');
  return response.data;
};

/**
 * Submit or re-submit a wholesale application
 */
export const submitWholesaleApplication = async (data) => {
  const response = await api.post('/wholesale/apply', data);
  return response.data;
};

// ── Admin Wholesale Management APIs ───────────────────────────

/**
 * Admin: List all wholesale applications with optional status filter and search query
 */
export const getAdminApplications = async (params = {}) => {
  const response = await api.get('/admin/wholesale-applications', { params });
  return response.data;
};

/**
 * Admin: Get single wholesale application details by ID
 */
export const getAdminApplicationById = async (id) => {
  const response = await api.get(`/admin/wholesale-applications/${id}`);
  return response.data;
};

/**
 * Admin: Approve a wholesale application
 */
export const approveApplication = async (id) => {
  const response = await api.patch(`/admin/wholesale-applications/${id}/approve`);
  return response.data;
};

/**
 * Admin: Reject a wholesale application with explanation
 */
export const rejectApplication = async (id, reason) => {
  const response = await api.patch(`/admin/wholesale-applications/${id}/reject`, { reason });
  return response.data;
};

// ── Notification APIs ──────────────────────────────────────────

/**
 * Get notifications for current user
 */
export const getNotifications = async (params = {}) => {
  const response = await api.get('/notifications', { params });
  return response.data;
};

/**
 * Mark notification as read
 */
export const markNotificationRead = async (id) => {
  const response = await api.patch(`/notifications/${id}/read`);
  return response.data;
};

/**
 * Mark all notifications as read
 */
export const markAllNotificationsRead = async () => {
  const response = await api.patch('/notifications/read-all');
  return response.data;
};
