// frontend/src/services/authApi.js
// All authentication API calls.
// Components call these functions; they never call axios directly.

import api from './api.js';

/**
 * Register a new retail customer.
 * @returns {{ user, token }}
 */
export const register = (data) =>
  api.post('/auth/register', data);

/**
 * Log in any user (CUSTOMER / WHOLESALE_CUSTOMER / ADMIN).
 * @returns {{ user, token }}
 */
export const login = (email, password) =>
  api.post('/auth/login', { email, password });

/**
 * Get the currently authenticated user's profile.
 * Requires JWT in Authorization header (set automatically by api.js interceptor).
 */
export const getProfile = () =>
  api.get('/auth/me');

/**
 * Update name, phone, or avatar.
 */
export const updateProfile = (data) =>
  api.patch('/auth/profile', data);

/**
 * Upload a profile avatar image (JPG, PNG, WebP).
 */
export const uploadAvatar = (file) => {
  const fd = new FormData();
  fd.append('image', file);
  return api.post('/auth/avatar', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

/**
 * Change the authenticated user's password.
 */
export const changePassword = (currentPasswordOrObj, newPassword) => {
  const payload =
    typeof currentPasswordOrObj === 'object' && currentPasswordOrObj !== null
      ? currentPasswordOrObj
      : { currentPassword: currentPasswordOrObj, newPassword };
  return api.patch('/auth/change-password', payload);
};

/**
 * Permanently delete/deactivate own customer account.
 */
export const deleteAccount = (password) =>
  api.delete('/auth/account', { data: { password } });

/**
 * Admin only: create a new admin account.
 */
export const createAdmin = (data) =>
  api.post('/auth/admin/create', data);
