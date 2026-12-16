// backend/src/services/passwordReset.service.js
// Secure 6-digit OTP generation, hashing, rate-limited verification,
// single-use reset authorization tokens, and transactional password updates.

import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import prisma from '../config/prismaClient.js';
import {
  sendPasswordResetOtpEmail,
  sendPasswordChangedEmail,
} from './email/email.service.js';

const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const RESET_TOKEN_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ATTEMPTS = 5;
const SALT_ROUNDS = 12;

function httpError(message, statusCode, extra = {}) {
  const err = new Error(message);
  err.statusCode = statusCode;
  Object.assign(err, extra);
  return err;
}

function getHmacKey() {
  return process.env.OTP_HMAC_SECRET || process.env.JWT_SECRET || 'clothmart-otp-secret';
}

export function hashOtpOrToken(value) {
  return crypto.createHmac('sha256', getHmacKey()).update(String(value)).digest('hex');
}

function timingSafeEqualHex(a, b) {
  const bufA = Buffer.from(String(a || ''), 'hex');
  const bufB = Buffer.from(String(b || ''), 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function maskEmail(email) {
  const [local = '', domain = ''] = String(email || '').split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
}

async function cleanupOldOtpRecords() {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  await prisma.passwordResetOtp.deleteMany({
    where: {
      createdAt: { lt: cutoff },
      OR: [
        { expiresAt: { lt: new Date() } },
        { usedAt: { not: null } },
        { invalidatedAt: { not: null } },
      ],
    },
  });
}

/**
 * Step 1: Request or resend a 6-digit password reset OTP.
 * Returns a generic response if the email is not registered (prevents enumeration).
 */
export async function requestPasswordResetOtp({ email }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const masked = maskEmail(cleanEmail);

  // Best-effort cleanup of stale OTP records
  cleanupOldOtpRecords().catch(() => {});

  const user = await prisma.user.findUnique({
    where: { email: cleanEmail },
    select: { id: true, name: true, email: true, isActive: true },
  });

  if (!user || !user.isActive) {
    console.info(`[PasswordReset] OTP request for ${masked}: no active matching user (generic 200 returned).`);
    return {
      message: 'If an account with that email exists, a 6-digit verification code has been sent.',
      maskedEmail: masked,
      expiresInSeconds: 300,
      resendCooldownSeconds: 60,
    };
  }

  const now = new Date();
  const latestActive = await prisma.passwordResetOtp.findFirst({
    where: {
      userId: user.id,
      purpose: 'PASSWORD_RESET',
      invalidatedAt: null,
      usedAt: null,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (latestActive && latestActive.resendAvailableAt > now) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((latestActive.resendAvailableAt.getTime() - now.getTime()) / 1000)
    );
    throw httpError(
      `Please wait ${retryAfterSeconds} seconds before requesting another OTP.`,
      429,
      { retryAfterSeconds }
    );
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = hashOtpOrToken(otp);
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);
  const resendAvailableAt = new Date(now.getTime() + RESEND_COOLDOWN_MS);

  const createdOtp = await prisma.$transaction(async (tx) => {
    // Invalidate any previous unused OTPs for this user
    await tx.passwordResetOtp.updateMany({
      where: {
        userId: user.id,
        purpose: 'PASSWORD_RESET',
        usedAt: null,
        invalidatedAt: null,
      },
      data: { invalidatedAt: now },
    });

    return tx.passwordResetOtp.create({
      data: {
        userId: user.id,
        email: user.email,
        otpHash,
        purpose: 'PASSWORD_RESET',
        attempts: 0,
        maxAttempts: MAX_ATTEMPTS,
        expiresAt,
        resendAvailableAt,
      },
    });
  });

  console.info(`[PasswordReset] OTP generated for ${masked} (expires in 5m).`);

  try {
    await sendPasswordResetOtpEmail({
      name: user.name,
      email: user.email,
      otp,
      expiresMinutes: 5,
    });
  } catch (emailErr) {
    // Invalidate the unsent OTP so the user is not locked out by the 60s cooldown,
    // and never falsely report email delivery success.
    await prisma.passwordResetOtp
      .update({
        where: { id: createdOtp.id },
        data: { invalidatedAt: new Date() },
      })
      .catch(() => {});

    throw httpError(
      'Unable to deliver the verification code email right now. Please try again shortly.',
      502
    );
  }

  return {
    message: 'If an account with that email exists, a 6-digit verification code has been sent.',
    maskedEmail: masked,
    expiresInSeconds: 300,
    resendCooldownSeconds: 60,
  };
}

/**
 * Step 2: Verify the 6-digit OTP and issue a short-lived single-use reset authorization token.
 */
export async function verifyPasswordResetOtp({ email, otp }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanOtp = String(otp || '').trim();

  if (!/^\d{6}$/.test(cleanOtp)) {
    throw httpError('Please enter a valid 6-digit numeric OTP.', 400);
  }

  const now = new Date();
  const record = await prisma.passwordResetOtp.findFirst({
    where: {
      email: cleanEmail,
      purpose: 'PASSWORD_RESET',
      invalidatedAt: null,
      usedAt: null,
      verifiedAt: null,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!record) {
    throw httpError('No active verification code found. Please request a new OTP.', 400);
  }

  if (record.expiresAt <= now) {
    await prisma.passwordResetOtp.update({
      where: { id: record.id },
      data: { invalidatedAt: now },
    });
    throw httpError('This verification code has expired. Please request a new OTP.', 400);
  }

  if (record.attempts >= record.maxAttempts) {
    await prisma.passwordResetOtp.update({
      where: { id: record.id },
      data: { invalidatedAt: now },
    });
    throw httpError('Maximum incorrect OTP attempts reached. Please request a new OTP.', 429);
  }

  const candidateHash = hashOtpOrToken(cleanOtp);
  const matches = timingSafeEqualHex(candidateHash, record.otpHash);

  if (!matches) {
    const nextAttempts = record.attempts + 1;
    const locked = nextAttempts >= record.maxAttempts;
    await prisma.passwordResetOtp.update({
      where: { id: record.id },
      data: {
        attempts: nextAttempts,
        ...(locked ? { invalidatedAt: now } : {}),
      },
    });
    if (locked) {
      throw httpError('Maximum incorrect OTP attempts reached. Please request a new OTP.', 429);
    }
    const remaining = record.maxAttempts - nextAttempts;
    throw httpError(
      `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      400
    );
  }

  const resetToken = crypto.randomBytes(32).toString('hex');
  const resetTokenHash = hashOtpOrToken(resetToken);
  const resetTokenExpiresAt = new Date(now.getTime() + RESET_TOKEN_EXPIRY_MS);

  const claimed = await prisma.passwordResetOtp.updateMany({
    where: {
      id: record.id,
      verifiedAt: null,
      usedAt: null,
      invalidatedAt: null,
    },
    data: {
      verifiedAt: now,
      resetTokenHash,
      resetTokenExpiresAt,
    },
  });

  if (claimed.count === 0) {
    throw httpError('This verification code has already been used. Please request a new OTP.', 400);
  }

  return {
    resetToken,
    expiresInSeconds: Math.floor(RESET_TOKEN_EXPIRY_MS / 1000),
  };
}

/**
 * Step 3: Reset password using the single-use authorization token issued after OTP verification.
 */
export async function resetPasswordWithToken({ email, resetToken, newPassword }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const tokenHash = hashOtpOrToken(String(resetToken || '').trim());
  const now = new Date();

  const record = await prisma.passwordResetOtp.findFirst({
    where: {
      email: cleanEmail,
      resetTokenHash: tokenHash,
      purpose: 'PASSWORD_RESET',
      verifiedAt: { not: null },
      usedAt: null,
      invalidatedAt: null,
    },
    include: {
      user: { select: { id: true, name: true, email: true, isActive: true } },
    },
  });

  if (!record || !record.user) {
    throw httpError('Invalid or already used password reset authorization. Please verify OTP again.', 400);
  }

  if (!record.resetTokenExpiresAt || record.resetTokenExpiresAt <= now) {
    await prisma.passwordResetOtp.update({
      where: { id: record.id },
      data: { invalidatedAt: now },
    });
    throw httpError('Password reset session expired. Please verify a new OTP.', 400);
  }

  const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordResetOtp.updateMany({
      where: {
        id: record.id,
        usedAt: null,
        invalidatedAt: null,
      },
      data: { usedAt: now },
    });

    if (claimed.count === 0) {
      throw httpError('Password reset token has already been used.', 400);
    }

    await tx.user.update({
      where: { id: record.userId },
      data: { password: hashedPassword },
    });

    await tx.passwordResetOtp.updateMany({
      where: {
        userId: record.userId,
        id: { not: record.id },
        usedAt: null,
        invalidatedAt: null,
      },
      data: { invalidatedAt: now },
    });
  });

  // Non-blocking notification email
  sendPasswordChangedEmail({ name: record.user.name, email: record.user.email }).catch((err) => {
    console.error('[PasswordReset] Password changed email failed:', err.message);
  });

  return { reset: true };
}
