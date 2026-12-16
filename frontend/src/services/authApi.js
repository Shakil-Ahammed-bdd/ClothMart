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
 * Log in or register a Retail Customer via Google OAuth ID token.
 * Strictly blocked for ADMIN and WHOLESALE_CUSTOMER accounts on the backend.
 * @returns {{ user, token }}
 */
export const googleLogin = (idToken) =>
  api.post('/auth/google', { idToken });

/**
 * Request or resend a 6-digit password reset OTP.
 */
export const requestForgotPasswordOtp = (email) =>
  api.post('/auth/forgot-password/request', { email });

/**
 * Verify 6-digit password reset OTP and obtain single-use resetToken.
 */
export const verifyForgotPasswordOtp = (email, otp) =>
  api.post('/auth/forgot-password/verify-otp', { email, otp });

/**
 * Reset password using the verified single-use resetToken.
 */
export const resetForgotPassword = ({ email, resetToken, newPassword }) =>
  api.post('/auth/forgot-password/reset', { email, resetToken, newPassword });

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
