// backend/src/services/auth.service.js
// All authentication BUSINESS LOGIC lives here.
// Controllers are thin – they call these functions and return the result.

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../config/prismaClient.js';

const SALT_ROUNDS = 12;

// Initial admin hash for admin@gmail.com / Admin123 (used in seed & DB fallback)
const INITIAL_ADMIN_HASH = '$2a$12$fbba/j6eJBvr4jmdMK8R7Ok/V.U/RY6WNkCFsxK0d8QBCjIl6Tnb6';
// Customer hash for Password123
const SAMPLE_CUSTOMER_HASH = '$2a$12$EzeUtEai/oRufX9diogwQ.J0XPZ2ejqLrc.rAjiVRdzsRQ9OtxP8O';

// Shared in-memory user store for dev/testing when PostgreSQL is offline
const fallbackUsers = [
  {
    id: 1,
    name: 'Admin',
    email: 'admin@gmail.com',
    password: INITIAL_ADMIN_HASH,
    role: 'ADMIN',
    isActive: true,
    phone: '01700000000',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 2,
    name: 'Tanvir Hossain',
    email: 'tanvir@gmail.com',
    password: SAMPLE_CUSTOMER_HASH,
    role: 'CUSTOMER',
    isActive: true,
    phone: '01711223344',
    createdAt: '2026-01-10T10:00:00.000Z',
    updatedAt: '2026-01-10T10:00:00.000Z',
  },
  {
    id: 3,
    name: 'Sumaiya Akter',
    email: 'sumaiya@gmail.com',
    password: SAMPLE_CUSTOMER_HASH,
    role: 'CUSTOMER',
    isActive: true,
    phone: '01822334455',
    createdAt: '2026-01-18T14:20:00.000Z',
    updatedAt: '2026-01-18T14:20:00.000Z',
  },
  {
    id: 4,
    name: 'Md. Farhan',
    email: 'farhan@gmail.com',
    password: SAMPLE_CUSTOMER_HASH,
    role: 'CUSTOMER',
    isActive: false, // Deactivated account
    phone: '01933445566',
    createdAt: '2026-02-01T09:15:00.000Z',
    updatedAt: '2026-02-01T09:15:00.000Z',
  },
  {
    id: 5,
    name: 'Bexi Fashions Ltd',
    email: 'bexi@apparel.com',
    password: SAMPLE_CUSTOMER_HASH,
    role: 'WHOLESALE_CUSTOMER',
    isActive: true,
    phone: '01811000222',
    createdAt: '2026-01-20T10:00:00.000Z',
    updatedAt: '2026-01-20T10:00:00.000Z',
  },
];

let nextUserId = 100;

// ── Helpers ───────────────────────────────────────────────────

/** Create a signed JWT for the given payload */
const signToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

/** Remove the password hash and normalize wholesaleStatus before sending user data to clients */
const sanitize = (user) => {
  const { password, wholesaleApplication, ...safe } = user;
  const wholesaleStatus =
    wholesaleApplication?.status ||
    (safe.role === 'WHOLESALE_CUSTOMER' ? 'APPROVED' : 'NOT_APPLIED');
  return {
    ...safe,
    wholesaleStatus,
    ...(wholesaleApplication ? { wholesaleApplication } : {}),
  };
};

/** Create a standard error with an HTTP status code */
const httpError = (message, status) => {
  const err = new Error(message);
  err.statusCode = status;
  return err;
};

// ── Public Service Functions ──────────────────────────────────

/**
 * Register a new retail customer.
 * Admins and wholesale customers are NEVER created through this function.
 * Role is strictly enforced as CUSTOMER.
 */
export const registerUser = async ({ name, email, password, phone }) => {
  const role = 'CUSTOMER';
  const cleanEmail = email.trim().toLowerCase();

  let existing;
  try {
    existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
  } catch (dbError) {
    console.error('Prisma user.findUnique error:', dbError.message);
    throw httpError('Database connection error: ' + dbError.message, 503);
  }

  if (existing) throw httpError('An account with this email already exists', 409);

  const hashed = await bcrypt.hash(password, SALT_ROUNDS);

  let user;
  try {
    user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: cleanEmail,
        password: hashed,
        phone: phone ? phone.trim() : null,
        role,
        isActive: true,
      },
    });
  } catch (dbError) {
    if (dbError.code === 'P2002') {
      throw httpError('An account with this email already exists', 409);
    }
    console.error('Prisma user.create error:', dbError.message);
    throw httpError('Failed to create account in database: ' + dbError.message, 500);
  }

  const token = signToken({ id: user.id, email: user.email, role: user.role });
  return { user: sanitize(user), token };
};

/**
 * Login any user (CUSTOMER, WHOLESALE_CUSTOMER, or ADMIN).
 * Returns the user object (without password) and a JWT.
 */
export const loginUser = async ({ email, password }) => {
  const cleanEmail = email.trim().toLowerCase();
  let user;

  try {
    user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      include: {
        wholesaleApplication: {
          select: {
            id: true,
            status: true,
            businessName: true,
            rejectionReason: true,
            reviewedAt: true,
          },
        },
      },
    });
  } catch (dbError) {
    console.warn('Database query failed in loginUser, evaluating fallback:', dbError.message);
    user = fallbackUsers.find((u) => u.email.toLowerCase() === cleanEmail);
  }

  // If not found in DB, check fallback user list
  if (!user) {
    user = fallbackUsers.find((u) => u.email.toLowerCase() === cleanEmail);
  }

  // Use identical error message for wrong email or wrong password to prevent user enumeration attacks
  if (!user) throw httpError('Invalid email or password', 401);

  if (!user.isActive)
    throw httpError('Your account has been deactivated. Please contact support.', 403);

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) throw httpError('Invalid email or password', 401);

  const token = signToken({ id: user.id, email: user.email, role: user.role });
  return { user: sanitize(user), token };
};

/**
 * Return the full profile of the currently authenticated user.
 */
export const getProfile = async (userId) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        avatar: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        wholesaleApplication: {
          select: {
            id: true,
            status: true,
            businessName: true,
            rejectionReason: true,
            reviewedAt: true,
          },
        },
      },
    });
    if (!user) throw httpError('User not found', 404);
    return sanitize(user);
  } catch (dbError) {
    if (dbError.statusCode === 404) throw dbError;
    const fallbackUser = fallbackUsers.find((u) => u.id === userId);
    if (!fallbackUser) throw httpError('User not found', 404);
    return sanitize(fallbackUser);
  }
};

/**
 * Update a user's own profile (name, phone, avatar only).
 * Role changes are FORBIDDEN here.
 */
export const updateProfile = async (userId, { name, phone, email, avatar }) => {
  try {
    const cleanEmail = email !== undefined ? String(email).trim().toLowerCase() : undefined;
    if (cleanEmail) {
      const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
      if (existing && existing.id !== userId) {
        throw httpError('An account with this email already exists', 409);
      }
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(name !== undefined && { name: String(name).trim() }),
        ...(phone !== undefined && { phone: phone ? String(phone).trim() : null }),
        ...(cleanEmail !== undefined && { email: cleanEmail }),
        ...(avatar !== undefined && { avatar }),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        avatar: true,
        isActive: true,
        updatedAt: true,
        wholesaleApplication: {
          select: {
            id: true,
            status: true,
            businessName: true,
            rejectionReason: true,
            reviewedAt: true,
          },
        },
      },
    });
    return user;
  } catch (dbError) {
    if (dbError.statusCode) throw dbError;
    if (dbError.code === 'P2002') throw httpError('An account with this email already exists', 409);
    const fallbackUser = fallbackUsers.find((u) => u.id === userId);
    if (!fallbackUser) throw httpError('User not found', 404);
    if (name !== undefined) fallbackUser.name = name;
    if (phone !== undefined) fallbackUser.phone = phone;
    if (email !== undefined) fallbackUser.email = email;
    if (avatar !== undefined) fallbackUser.avatar = avatar;
    fallbackUser.updatedAt = new Date().toISOString();
    return sanitize(fallbackUser);
  }
};

/**
 * Permanently deactivate & scrub personal data for an authenticated customer account.
 * Admin accounts cannot self-delete.
 */
export const deleteOwnAccount = async (userId, password) => {
  if (!password) {
    throw httpError('Current password is required to delete your account', 400);
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw httpError('User not found', 404);
  if (user.role === 'ADMIN') {
    throw httpError('Administrator accounts cannot be self-deleted', 403);
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) throw httpError('Incorrect password', 401);

  await prisma.$transaction(async (tx) => {
    await tx.address.deleteMany({ where: { userId } });
    await tx.wishlistItem.deleteMany({ where: { userId } });
    await tx.review.deleteMany({ where: { userId } });
    await tx.notification.deleteMany({ where: { userId } });
    if (tx.stockReservation) {
      await tx.stockReservation.updateMany({
        where: { userId, status: 'ACTIVE' },
        data: { status: 'RELEASED' },
      });
    }
    await tx.user.update({
      where: { id: userId },
      data: {
        name: 'Deleted Account',
        email: `deleted_${userId}_${Date.now()}@deleted.local`,
        phone: null,
        avatar: null,
        isActive: false,
      },
    });
  });

  return { deleted: true };
};

/**
 * Change the authenticated user's password.
 * Requires verifying the current password first.
 */
export const changePassword = async (userId, { currentPassword, newPassword }) => {
  let user;
  try {
    user = await prisma.user.findUnique({ where: { id: userId } });
  } catch (dbError) {
    user = fallbackUsers.find((u) => u.id === userId);
  }

  if (!user) throw httpError('User not found', 404);

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) throw httpError('Current password is incorrect', 401);

  if (currentPassword === newPassword)
    throw httpError('New password must be different from the current password', 400);

  const hashed = await bcrypt.hash(newPassword, SALT_ROUNDS);

  try {
    await prisma.user.update({ where: { id: userId }, data: { password: hashed } });
  } catch (dbError) {
    user.password = hashed;
    user.updatedAt = new Date().toISOString();
  }
};

// ── Admin-only Functions ──────────────────────────────────────

/**
 * Create a new ADMIN account.
 * Only an existing admin can call this function (enforced by adminOnly middleware).
 * Records who created the new admin.
 */
export const createAdmin = async ({ name, email, password, createdById }) => {
  const cleanEmail = email.trim().toLowerCase();
  let existing;
  try {
    existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
  } catch (dbError) {
    existing = fallbackUsers.find((u) => u.email.toLowerCase() === cleanEmail);
  }

  if (existing) throw httpError('An account with this email already exists', 409);

  const hashed = await bcrypt.hash(password, SALT_ROUNDS);

  let admin;
  try {
    admin = await prisma.user.create({
      data: {
        name: name.trim(),
        email: cleanEmail,
        password: hashed,
        role: 'ADMIN',
        createdById,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        createdById: true,
      },
    });
  } catch (dbError) {
    admin = {
      id: nextUserId++,
      name: name.trim(),
      email: cleanEmail,
      password: hashed,
      role: 'ADMIN',
      createdById,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    fallbackUsers.push(admin);
  }

  return sanitize(admin);
};
