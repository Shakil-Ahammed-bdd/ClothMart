// backend/src/services/email/emailNotification.service.js
// Centralized, database-driven email notification policy & dispatcher.
// Controls Order, Payment, and Delivery emails via StoreSetting (key: email_notification_settings)
// with audit logging, deduplication, and non-blocking error handling.

import crypto from 'node:crypto';
import prisma from '../../config/prismaClient.js';
import { sendEmail } from './email.service.js';
import {
  buildDeliveryNotificationEmail,
  buildOrderNotificationEmail,
  buildPaymentNotificationEmail,
  buildSuspiciousLoginAlertEmail,
} from './emailTemplates.js';
import { logAdminAction } from '../adminOperations.service.js';

export const EMAIL_SETTINGS_KEY = 'email_notification_settings';

export const DEFAULT_EMAIL_NOTIFICATION_SETTINGS = {
  // Order Notifications
  orderConfirmation: true,
  orderProcessing: true,
  orderConfirmed: true,
  orderCancelled: true,
  // Payment Notifications
  paymentReceived: true,
  paymentFailed: true,
  paymentRefunded: true,
  paymentStatusUpdated: false,
  // Delivery Notifications
  orderShipped: true,
  outForDelivery: true,
  deliveryCompleted: true,
  deliveryFailed: true,
  trackingUpdated: true,
};

export const VALID_EMAIL_SETTING_KEYS = Object.keys(DEFAULT_EMAIL_NOTIFICATION_SETTINGS);

// Bounded in-memory deduplication cache (prevents duplicate emails for the exact same event burst)
const recentEvents = new Map();
const DEDUPE_WINDOW_MS = 2 * 60 * 1000;

function isDuplicateEvent(dedupeKey) {
  if (!dedupeKey) return false;
  const now = Date.now();
  const prev = recentEvents.get(dedupeKey);
  if (prev && now - prev < DEDUPE_WINDOW_MS) {
    return true;
  }
  recentEvents.set(dedupeKey, now);
  if (recentEvents.size > 1000) {
    for (const [k, ts] of recentEvents.entries()) {
      if (now - ts >= DEDUPE_WINDOW_MS) recentEvents.delete(k);
    }
  }
  return false;
}

export async function getEmailNotificationSettings() {
  try {
    const row = await prisma.storeSetting.findUnique({
      where: { key: EMAIL_SETTINGS_KEY },
    });
    const saved = row?.value && typeof row.value === 'object' ? row.value : {};
    const merged = { ...DEFAULT_EMAIL_NOTIFICATION_SETTINGS };
    for (const key of VALID_EMAIL_SETTING_KEYS) {
      if (typeof saved[key] === 'boolean') {
        merged[key] = saved[key];
      }
    }
    return merged;
  } catch (err) {
    console.warn('[EmailPolicy] Failed to load settings from DB, using defaults:', err.message);
    return { ...DEFAULT_EMAIL_NOTIFICATION_SETTINGS };
  }
}

export async function updateEmailNotificationSettings(patch = {}, adminId = null) {
  const current = await getEmailNotificationSettings();
  const next = { ...current };
  const changes = {};

  for (const key of VALID_EMAIL_SETTING_KEYS) {
    if (patch[key] !== undefined) {
      const boolVal = Boolean(patch[key]);
      if (next[key] !== boolVal) {
        changes[key] = { from: next[key], to: boolVal };
      }
      next[key] = boolVal;
    }
  }

  await prisma.storeSetting.upsert({
    where: { key: EMAIL_SETTINGS_KEY },
    update: { value: next },
    create: { key: EMAIL_SETTINGS_KEY, value: next },
  });

  if (Object.keys(changes).length > 0) {
    await logAdminAction(adminId, 'UPDATE_EMAIL_NOTIFICATION_SETTINGS', 'EmailNotificationSettings', EMAIL_SETTINGS_KEY, {
      changes,
    });
  }

  return next;
}

/**
 * Core gated dispatcher for Admin-controlled transactional emails.
 * Never throws: SMTP failures or disabled toggles never break business operations.
 */
export async function dispatchTransactionalEmail(eventKey, { to, buildPayload, dedupeKey = null }) {
  if (!VALID_EMAIL_SETTING_KEYS.includes(eventKey)) {
    console.warn(`[EmailPolicy] Ignored unknown event key: ${eventKey}`);
    return { sent: false, skipped: true, reason: 'INVALID_EVENT_KEY' };
  }
  if (!to || typeof buildPayload !== 'function') {
    return { sent: false, skipped: true, reason: 'MISSING_RECIPIENT' };
  }

  const settings = await getEmailNotificationSettings();
  if (!settings[eventKey]) {
    console.info(`[EmailPolicy] Skipped "${eventKey}" (disabled by Admin setting).`);
    return { sent: false, skipped: true, reason: 'DISABLED_BY_ADMIN' };
  }

  if (isDuplicateEvent(dedupeKey)) {
    console.info(`[EmailPolicy] Deduplicated "${eventKey}" (${dedupeKey}).`);
    return { sent: false, skipped: true, reason: 'DUPLICATE_EVENT' };
  }

  try {
    const { subject, html, text } = buildPayload();
    const res = await sendEmail({ to, subject, html, text }, { retries: 2 });
    return { sent: true, skipped: false, messageId: res.messageId };
  } catch (err) {
    console.warn(`[EmailPolicy] Delivery failed for "${eventKey}": ${err.message}`);
    return { sent: false, skipped: false, error: err.message };
  }
}

// ── Order Email Helpers ─────────────────────────────────────────────────
async function loadOrderRecipient(orderId) {
  const order = await prisma.order.findUnique({
    where: { id: Number(orderId) },
    select: {
      id: true,
      orderType: true,
      status: true,
      deliveryStatus: true,
      totalAmount: true,
      trackingNumber: true,
      deliveryPartner: true,
      paymentMethod: true,
      user: { select: { name: true, email: true } },
    },
  });
  return order && order.user?.email ? order : null;
}

export async function notifyOrderEvent(eventKey, orderOrId, extra = {}) {
  const order = typeof orderOrId === 'object' && orderOrId?.user?.email
    ? orderOrId
    : await loadOrderRecipient(typeof orderOrId === 'object' ? orderOrId?.id : orderOrId);
  if (!order) return { sent: false, skipped: true, reason: 'NO_RECIPIENT' };

  const copyMap = {
    orderConfirmation: {
      statusLabel: 'Order Placed',
      heading: `Order #${order.id} Confirmed`,
      summary: 'thank you for your order! We have received it and will begin processing shortly.',
      tone: 'green',
    },
    orderConfirmed: {
      statusLabel: 'Confirmed',
      heading: `Order #${order.id} Has Been Confirmed`,
      summary: 'your order has been reviewed and confirmed by our team.',
      tone: 'green',
    },
    orderProcessing: {
      statusLabel: 'Processing',
      heading: `Order #${order.id} Is Being Prepared`,
      summary: 'our warehouse team is currently packing and preparing your order.',
      tone: 'pink',
    },
    orderCancelled: {
      statusLabel: 'Cancelled',
      heading: `Order #${order.id} Was Cancelled`,
      summary: 'your order has been cancelled. If you have any questions, please contact our support desk.',
      tone: 'red',
    },
  };
  const meta = copyMap[eventKey] || {
    statusLabel: String(order.status || 'Updated'),
    heading: `Order #${order.id} Update`,
    summary: 'there is a new update on your ClothMart order.',
    tone: 'pink',
  };

  return dispatchTransactionalEmail(eventKey, {
    to: order.user.email,
    dedupeKey: `order:${order.id}:${eventKey}:${extra.dedupeSuffix || ''}`,
    buildPayload: () =>
      buildOrderNotificationEmail({
        name: order.user.name,
        orderId: order.id,
        orderType: order.orderType,
        totalAmount: order.totalAmount,
        trackingNumber: extra.trackingNumber ?? order.trackingNumber,
        deliveryPartner: extra.deliveryPartner ?? order.deliveryPartner,
        notes: extra.notes || null,
        ...meta,
      }),
  });
}

// ── Payment Email Helpers ───────────────────────────────────────────────
export async function notifyPaymentEvent(eventKey, orderOrId, extra = {}) {
  const order = typeof orderOrId === 'object' && orderOrId?.user?.email
    ? orderOrId
    : await loadOrderRecipient(typeof orderOrId === 'object' ? orderOrId?.id : orderOrId);
  if (!order) return { sent: false, skipped: true, reason: 'NO_RECIPIENT' };

  const copyMap = {
    paymentReceived: { statusLabel: 'Received', heading: 'Payment Received', summary: `we have received your payment for Order #${order.id}.`, tone: 'green' },
    paymentFailed: { statusLabel: 'Failed', heading: 'Payment Could Not Be Completed', summary: `your payment attempt for Order #${order.id} failed. Please retry or contact support.`, tone: 'red' },
    paymentRefunded: { statusLabel: 'Refunded', heading: 'Payment Refunded', summary: `a refund has been processed for Order #${order.id}.`, tone: 'amber' },
    paymentStatusUpdated: { statusLabel: 'Status Updated', heading: 'Payment Status Updated', summary: `the payment status for Order #${order.id} has been updated.`, tone: 'pink' },
  };
  const meta = copyMap[eventKey];
  if (!meta) return { sent: false, skipped: true, reason: 'INVALID_EVENT_KEY' };

  return dispatchTransactionalEmail(eventKey, {
    to: order.user.email,
    dedupeKey: `payment:${order.id}:${eventKey}:${extra.dedupeSuffix || ''}`,
    buildPayload: () =>
      buildPaymentNotificationEmail({
        name: order.user.name,
        orderId: order.id,
        orderType: order.orderType,
        totalAmount: order.totalAmount,
        paymentMethod: extra.paymentMethod || order.paymentMethod || 'Cash on Delivery',
        notes: extra.notes || null,
        ...meta,
      }),
  });
}

// ── Delivery Email Helpers ──────────────────────────────────────────────
export async function notifyDeliveryEvent(eventKey, orderOrId, extra = {}) {
  const order = typeof orderOrId === 'object' && orderOrId?.user?.email
    ? orderOrId
    : await loadOrderRecipient(typeof orderOrId === 'object' ? orderOrId?.id : orderOrId);
  if (!order) return { sent: false, skipped: true, reason: 'NO_RECIPIENT' };

  const copyMap = {
    orderShipped: { statusLabel: 'Shipped', heading: `Order #${order.id} Has Shipped!`, summary: 'your order has been dispatched and is on its way.', tone: 'pink' },
    outForDelivery: { statusLabel: 'Out for Delivery', heading: `Order #${order.id} Is Out for Delivery`, summary: 'our delivery partner is out delivering your order today.', tone: 'amber' },
    deliveryCompleted: { statusLabel: 'Delivered', heading: `Order #${order.id} Delivered`, summary: 'your order has been delivered. Thank you for shopping with ClothMart!', tone: 'green' },
    deliveryFailed: { statusLabel: 'Delivery Failed', heading: `Delivery Attempt Failed — Order #${order.id}`, summary: 'our courier was unable to complete delivery. We will reach out to coordinate another attempt.', tone: 'red' },
    trackingUpdated: { statusLabel: 'Tracking Updated', heading: `Tracking Updated — Order #${order.id}`, summary: 'new courier or tracking details have been added to your order.', tone: 'pink' },
  };
  const meta = copyMap[eventKey];
  if (!meta) return { sent: false, skipped: true, reason: 'INVALID_EVENT_KEY' };

  return dispatchTransactionalEmail(eventKey, {
    to: order.user.email,
    dedupeKey: `delivery:${order.id}:${eventKey}:${extra.trackingNumber || order.trackingNumber || ''}`,
    buildPayload: () =>
      buildDeliveryNotificationEmail({
        name: order.user.name,
        orderId: order.id,
        orderType: order.orderType,
        trackingNumber: extra.trackingNumber ?? order.trackingNumber,
        deliveryPartner: extra.deliveryPartner ?? order.deliveryPartner,
        notes: extra.notes || null,
        ...meta,
      }),
  });
}

// ── New Device / Suspicious Login Detection (System-Controlled) ─────────
function parseUserAgent(ua = '') {
  const s = String(ua || '');
  let browser = 'Unknown Browser';
  if (/Edg\//i.test(s)) browser = 'Microsoft Edge';
  else if (/Chrome\//i.test(s) && !/Chromium/i.test(s)) browser = 'Google Chrome';
  else if (/Firefox\//i.test(s)) browser = 'Mozilla Firefox';
  else if (/Safari\//i.test(s) && !/Chrome\//i.test(s)) browser = 'Safari';
  else if (/OPR\//i.test(s)) browser = 'Opera';

  let os = 'Unknown OS';
  if (/Windows NT/i.test(s)) os = 'Windows';
  else if (/Android/i.test(s)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(s)) os = 'iOS';
  else if (/Mac OS X/i.test(s)) os = 'macOS';
  else if (/Linux/i.test(s)) os = 'Linux';

  const device = /Mobile|Android|iPhone/i.test(s) ? 'Mobile Device' : /iPad|Tablet/i.test(s) ? 'Tablet' : 'Desktop / Laptop';
  return { browser, os, device };
}

/**
 * Checks whether a login comes from a previously unseen browser+OS+device fingerprint.
 * - First-ever login records a baseline device (NO false alert immediately after registration).
 * - Known device login updates lastSeenAt (NO email).
 * - IP changes alone NEVER trigger an alert.
 * - Genuinely unseen device fingerprint triggers a system-controlled Security Alert email.
 */
export async function checkLoginDeviceAndAlert(user, { userAgent = '', ip = null, location = null } = {}) {
  try {
    if (!user?.id || !user?.email || !userAgent) return { alerted: false, reason: 'NO_METADATA' };
    const { browser, os, device } = parseUserAgent(userAgent);
    // Fingerprint strictly based on browser + OS + device class (NOT IP alone)
    const rawFingerprint = `${browser}|${os}|${device}`;
    const deviceFingerprint = crypto.createHash('sha256').update(rawFingerprint).digest('hex').slice(0, 32);
    const now = new Date();

    const existingDevices = await prisma.userLoginDevice.findMany({
      where: { userId: user.id },
      select: { id: true, deviceFingerprint: true },
    });

    const match = existingDevices.find((d) => d.deviceFingerprint === deviceFingerprint);
    if (match) {
      await prisma.userLoginDevice.update({
        where: { id: match.id },
        data: {
          lastSeenAt: now,
          ...(ip ? { lastIp: String(ip).slice(0, 64) } : {}),
          ...(location ? { lastLocation: String(location).slice(0, 120) } : {}),
        },
      });
      return { alerted: false, reason: 'KNOWN_DEVICE' };
    }

    await prisma.userLoginDevice.create({
      data: {
        userId: user.id,
        deviceFingerprint,
        deviceLabel: `${browser} on ${os}`,
        browser,
        os,
        lastIp: ip ? String(ip).slice(0, 64) : null,
        lastLocation: location ? String(location).slice(0, 120) : null,
        firstSeenAt: now,
        lastSeenAt: now,
      },
    });

    // Very first device ever recorded for this user → establish baseline without false alarm
    if (existingDevices.length === 0) {
      return { alerted: false, reason: 'BASELINE_DEVICE' };
    }

    const { subject, html, text } = buildSuspiciousLoginAlertEmail({
      name: user.name,
      device,
      browser,
      os,
      location: location || 'Unavailable',
      ip,
      loginAt: now,
    });
    await sendEmail({ to: user.email, subject, html, text }, { retries: 1 });
    return { alerted: true, device: `${browser} on ${os}` };
  } catch (err) {
    console.warn(`[EmailPolicy] Login security check skipped: ${err.message}`);
    return { alerted: false, error: err.message };
  }
}
