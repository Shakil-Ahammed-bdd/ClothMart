// backend/src/controllers/auth.controller.js
// Thin HTTP handler layer.
// Each function: validates → calls service → sends response.
// Never contains business logic – that lives in auth.service.js.

import { validationResult } from 'express-validator';
import * as authService         from '../services/auth.service.js';
import * as passwordResetSvc    from '../services/passwordReset.service.js';
import prisma                   from '../config/prismaClient.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

// ── Helpers ───────────────────────────────────────────────────

/** Check express-validator result and bail early on errors */
const checkValidation = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    sendError(res, 'Validation failed', 422, errors.array());
    return false;
  }
  return true;
};

// ── Controllers ───────────────────────────────────────────────

/**
 * POST /api/auth/register
 * Public – create a new retail customer account.
 */
export const register = async (req, res, next) => {
  try {
    if (!checkValidation(req, res)) return;
    const { name, email, password, phone } = req.body;
    const result = await authService.registerUser({ name, email, password, phone });
    sendSuccess(res, result, 'Account created successfully', 201);
  } catch (err) { next(err); }
};

const extractClientMeta = (req) => {
  const city = req.headers['x-vercel-ip-city'];
  const country = req.headers['x-vercel-ip-country'];
  const location = [city ? decodeURIComponent(String(city)) : null, country ? String(country) : null]
    .filter(Boolean)
    .join(', ');
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return {
    userAgent: String(req.headers['user-agent'] || ''),
    ip: forwarded || req.ip || req.socket?.remoteAddress || null,
    location: location || null,
  };
};

/**
 * POST /api/auth/login
 * Public – login any user role.
 */
export const login = async (req, res, next) => {
  try {
    if (!checkValidation(req, res)) return;
    const { email, password } = req.body;
    const result = await authService.loginUser({ email, password }, extractClientMeta(req));
    sendSuccess(res, result, 'Login successful');
  } catch (err) { next(err); }
};

/**
 * POST /api/auth/google
 * Public – authenticate/register Retail Customers (CUSTOMER) via Google ID token.
 * Blocks ADMIN and WHOLESALE_CUSTOMER accounts.
 */
export const googleLogin = async (req, res, next) => {
  try {
    if (!checkValidation(req, res)) return;
    const { idToken } = req.body;
    const result = await authService.googleLoginUser({ idToken }, undefined, extractClientMeta(req));
    sendSuccess(res, result, 'Google sign-in successful');
  } catch (err) { next(err); }
};

/**
 * POST /api/auth/forgot-password/request
 * Public – request/resend 6-digit OTP for password reset (generic response on unknown email).
 */
export const requestForgotPasswordOtp = async (req, res, next) => {
  try {
    if (!checkValidation(req, res)) return;
    const result = await passwordResetSvc.requestPasswordResetOtp({ email: req.body.email });
    sendSuccess(res, result, result.message);
  } catch (err) { next(err); }
};

/**
 * POST /api/auth/forgot-password/verify-otp
 * Public – verify 6-digit OTP and receive short-lived single-use resetToken.
 */
export const verifyForgotPasswordOtp = async (req, res, next) => {
  try {
    if (!checkValidation(req, res)) return;
    const { email, otp } = req.body;
    const result = await passwordResetSvc.verifyPasswordResetOtp({ email, otp });
    sendSuccess(res, result, 'Verification code confirmed');
  } catch (err) { next(err); }
};

/**
 * POST /api/auth/forgot-password/reset
 * Public – reset password using the verified single-use resetToken.
 */
export const resetForgotPassword = async (req, res, next) => {
  try {
    if (!checkValidation(req, res)) return;
    const { email, resetToken, newPassword } = req.body;
    await passwordResetSvc.resetPasswordWithToken({ email, resetToken, newPassword });
    sendSuccess(res, null, 'Password updated successfully. You can now sign in with your new password.');
  } catch (err) { next(err); }
};

/**
 * GET /api/auth/me
 * Protected – return current user's profile.
 */
export const getProfile = async (req, res, next) => {
  try {
    const user = await authService.getProfile(req.user.id);
    sendSuccess(res, user);
  } catch (err) { next(err); }
};

/**
 * PATCH /api/auth/profile
 * Protected – update name, phone, avatar.
 */
export const updateProfile = async (req, res, next) => {
  try {
    if (!checkValidation(req, res)) return;
    const { name, phone, email, avatar } = req.body;
    const user = await authService.updateProfile(req.user.id, { name, phone, email, avatar });
    sendSuccess(res, user, 'Profile updated');
  } catch (err) { next(err); }
};

/**
 * POST /api/auth/avatar
 * Protected – upload and persist user's profile avatar image.
 */
export const uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return sendError(res, 'Please select a JPG, PNG, or WebP image file.', 400);
    }
    const avatarUrl = `/api/uploads/avatars/${req.file.filename}`;
    const user = await authService.updateProfile(req.user.id, { avatar: avatarUrl });
    sendSuccess(res, { user, url: avatarUrl }, 'Profile photo updated');
  } catch (err) { next(err); }
};

/**
 * DELETE /api/auth/account
 * Protected – permanently delete/anonymize current user account.
 */
export const deleteAccount = async (req, res, next) => {
  try {
    await authService.deleteOwnAccount(req.user.id, req.body?.password);
    sendSuccess(res, null, 'Your account has been permanently deleted');
  } catch (err) { next(err); }
};

/**
 * PATCH /api/auth/change-password
 * Protected – change own password.
 */
export const changePassword = async (req, res, next) => {
  try {
    if (!checkValidation(req, res)) return;
    const { currentPassword, newPassword } = req.body;
    await authService.changePassword(req.user.id, { currentPassword, newPassword });
    sendSuccess(res, null, 'Password changed successfully');
  } catch (err) { next(err); }
};

/**
 * POST /api/auth/admin/create
 * Admin only – create a new admin account.
 */
export const createAdmin = async (req, res, next) => {
  try {
    if (!checkValidation(req, res)) return;
    const { name, email, password } = req.body;
    const admin = await authService.createAdmin({ name, email, password, createdById: req.user.id });
    sendSuccess(res, admin, 'Admin account created successfully', 201);
  } catch (err) { next(err); }
};

// ── Customer Address Book ──────────────────────────────────────
export const getAddresses = async (req, res, next) => {
  try {
    const rows = await prisma.address.findMany({
      where: { userId: req.user.id },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
    const addresses = rows.map((a) => ({ ...a, division: a.state, label: a.isDefault ? 'Default' : a.city }));
    sendSuccess(res, { addresses }, 'Addresses retrieved');
  } catch (err) { next(err); }
};

export const createAddress = async (req, res, next) => {
  try {
    const { fullName, phone, street, city, division, state, postalCode, isDefault } = req.body;
    if (!fullName || !phone || !street || !city) {
      return sendError(res, 'Full name, phone, street, and city are required.', 400);
    }
    if (isDefault) {
      await prisma.address.updateMany({ where: { userId: req.user.id }, data: { isDefault: false } });
    }
    const address = await prisma.address.create({
      data: {
        userId: req.user.id,
        fullName: String(fullName).trim(),
        phone: String(phone).trim(),
        street: String(street).trim(),
        city: String(city).trim(),
        state: String(division || state || 'Dhaka').trim(),
        postalCode: String(postalCode || '1200').trim(),
        isDefault: Boolean(isDefault),
      },
    });
    sendSuccess(res, { address: { ...address, division: address.state } }, 'Address saved', 201);
  } catch (err) { next(err); }
};

export const updateAddress = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.address.findUnique({ where: { id } });
    if (!existing || existing.userId !== req.user.id) {
      return sendError(res, 'Address not found', 404);
    }
    const { fullName, phone, street, city, division, state, postalCode, isDefault } = req.body;
    if (isDefault) {
      await prisma.address.updateMany({ where: { userId: req.user.id }, data: { isDefault: false } });
    }
    const address = await prisma.address.update({
      where: { id },
      data: {
        ...(fullName !== undefined ? { fullName: String(fullName).trim() } : {}),
        ...(phone !== undefined ? { phone: String(phone).trim() } : {}),
        ...(street !== undefined ? { street: String(street).trim() } : {}),
        ...(city !== undefined ? { city: String(city).trim() } : {}),
        ...(division !== undefined || state !== undefined ? { state: String(division || state || 'Dhaka').trim() } : {}),
        ...(postalCode !== undefined ? { postalCode: String(postalCode || '1200').trim() } : {}),
        ...(isDefault !== undefined ? { isDefault: Boolean(isDefault) } : {}),
      },
    });
    sendSuccess(res, { address: { ...address, division: address.state } }, 'Address updated');
  } catch (err) { next(err); }
};

export const deleteAddress = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.address.findUnique({ where: { id } });
    if (!existing || existing.userId !== req.user.id) {
      return sendError(res, 'Address not found', 404);
    }
    await prisma.address.delete({ where: { id } });
    sendSuccess(res, { id }, 'Address deleted');
  } catch (err) { next(err); }
};
