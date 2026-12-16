// backend/src/services/email/email.service.js
// Reusable Nodemailer SMTP email service with STARTTLS (Port 587) support,
// transporter.verify() diagnostics, retry logic, and secret-safe logging.

import nodemailer from 'nodemailer';
import {
  buildWelcomeEmail,
  buildPasswordResetOtpEmail,
  buildPasswordChangedEmail,
  buildWholesaleApprovedEmail,
  buildWholesaleRejectedEmail,
} from './emailTemplates.js';

let cachedTransporter = null;
let transporterOverride = null;

function maskEmailForLog(email) {
  const [local = '', domain = ''] = String(email || '').split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

/**
 * Allow automated tests to inject a real Nodemailer transporter (e.g. pointing at a local SMTP server).
 */
export function setEmailTransporterOverride(customTransporter) {
  transporterOverride = customTransporter;
}

export function resetEmailTransporterCache() {
  cachedTransporter = null;
}

export function isSmtpConfigured() {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getSmtpConfigSummary() {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 587);
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? String(process.env.SMTP_SECURE).toLowerCase() === 'true'
      : port === 465;
  const requireTLS = !secure && port === 587;
  return { host, port, secure, requireTLS };
}

function getTransporter() {
  if (transporterOverride) return transporterOverride;
  if (cachedTransporter) return cachedTransporter;

  if (!isSmtpConfigured()) {
    const err = new Error('SMTP credentials (SMTP_USER / SMTP_PASS) are not configured in backend/.env.');
    err.code = 'SMTP_NOT_CONFIGURED';
    throw err;
  }

  const { host, port, secure, requireTLS } = getSmtpConfigSummary();

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  return cachedTransporter;
}

/**
 * Verify SMTP server connectivity and authentication using Nodemailer transporter.verify().
 * Never logs SMTP_PASS or secrets.
 */
export async function verifySmtpConnection() {
  if (!transporterOverride && !isSmtpConfigured()) {
    console.warn('[EmailService] SMTP skipped: SMTP_USER or SMTP_PASS is missing in backend/.env.');
    return { ok: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  const { host, port, secure, requireTLS } = getSmtpConfigSummary();
  try {
    const transporter = getTransporter();
    await transporter.verify();
    console.info(
      `[EmailService] SMTP connection verified (${host}:${port}, secure=${secure}, requireTLS=${requireTLS}).`
    );
    return { ok: true, host, port, secure, requireTLS };
  } catch (err) {
    console.error(
      `[EmailService] SMTP verification failed (${host}:${port}, secure=${secure}): ${err.message}`
    );
    return { ok: false, host, port, secure, error: err.message };
  }
}

/**
 * Send a transactional email with bounded retry on transient failures and diagnostic logging.
 */
export async function sendEmail({ to, subject, html, text }, { retries = 2, retryDelayMs = 400 } = {}) {
  const from = process.env.EMAIL_FROM || process.env.SMTP_USER || 'ClothMart <no-reply@clothmart.com>';
  const maskedTo = maskEmailForLog(to);
  let lastError;

  for (let attempt = 1; attempt <= retries + 1; attempt++) {
    try {
      const transporter = getTransporter();
      const info = await transporter.sendMail({ from, to, subject, html, text });
      console.info(
        `[EmailService] Email sent: "${subject}" -> ${maskedTo} (messageId=${info.messageId}, attempt=${attempt})`
      );
      return { sent: true, messageId: info.messageId, attempts: attempt };
    } catch (err) {
      lastError = err;
      if (err.code === 'SMTP_NOT_CONFIGURED') {
        break;
      }
      if (attempt <= retries) {
        await new Promise((r) => setTimeout(r, retryDelayMs * attempt));
      }
    }
  }

  console.error(
    `[EmailService] Delivery failed: "${subject}" -> ${maskedTo} | reason=${lastError?.message}`
  );
  throw lastError;
}

/**
 * Send non-blocking Welcome / Registration Confirmation email via the shared email service.
 */
export async function sendWelcomeEmail({ name, email }) {
  const { subject, html, text } = buildWelcomeEmail({ name });
  return sendEmail({ to: email, subject, html, text }, { retries: 2 });
}

/**
 * Send Password Reset 6-digit OTP email via the shared email service.
 */
export async function sendPasswordResetOtpEmail({ name, email, otp, expiresMinutes = 5 }) {
  const { subject, html, text } = buildPasswordResetOtpEmail({ name, email, otp, expiresMinutes });
  return sendEmail({ to: email, subject, html, text }, { retries: 1 });
}

/**
 * Send Password Changed confirmation notification via the shared email service.
 */
export async function sendPasswordChangedEmail({ name, email }) {
  const { subject, html, text } = buildPasswordChangedEmail({ name });
  return sendEmail({ to: email, subject, html, text }, { retries: 1 });
}

/**
 * Send Wholesale Account Approved email via the shared email service.
 */
export async function sendWholesaleApprovedEmail({ name, email, businessName }) {
  const { subject, html, text } = buildWholesaleApprovedEmail({ name, businessName });
  return sendEmail({ to: email, subject, html, text }, { retries: 2 });
}

/**
 * Send Wholesale Account Rejected email via the shared email service.
 */
export async function sendWholesaleRejectedEmail({ name, email, businessName, reason }) {
  const { subject, html, text } = buildWholesaleRejectedEmail({ name, businessName, reason });
  return sendEmail({ to: email, subject, html, text }, { retries: 2 });
}
