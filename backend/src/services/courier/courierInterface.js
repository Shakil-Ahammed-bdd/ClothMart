// backend/src/services/courier/courierInterface.js
// Common courier service interface, status normalization, phone validation,
// credential encryption/masking helpers, and structured CourierError.

import crypto from 'crypto';

export const COURIER_PROVIDERS = ['STEADFAST', 'PATHAO'];

export const NORMALIZED_STATUSES = [
  'PENDING',
  'BOOKED',
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
  'RETURNED',
  'CANCELLED',
];

export const STATUS_LABELS = {
  PENDING: 'Pending',
  BOOKED: 'Booked',
  PICKED_UP: 'Picked Up',
  IN_TRANSIT: 'In Transit',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  DELIVERY_FAILED: 'Delivery Failed',
  RETURNED: 'Returned',
  CANCELLED: 'Cancelled',
};

export const NORMALIZED_TO_DELIVERY_STATUS = {
  PENDING: 'PENDING',
  BOOKED: 'READY_FOR_DISPATCH',
  PICKED_UP: 'SHIPPED',
  IN_TRANSIT: 'SHIPPED',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  DELIVERY_FAILED: 'DELIVERY_FAILED',
  RETURNED: 'RETURNED',
  CANCELLED: 'CANCELLED',
};

export class CourierError extends Error {
  constructor(message, { provider, statusCode = 502, code = 'COURIER_ERROR', rawError = null } = {}) {
    super(message);
    this.name = 'CourierError';
    this.provider = provider;
    this.statusCode = statusCode;
    this.code = code;
    this.rawError = rawError;
  }
}

/**
 * Normalize Bangladeshi mobile numbers into 11-digit 01XXXXXXXXX format.
 */
export function normalizeBdPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/[^\d]/g, '');
  let normalized = digits;
  if (digits.startsWith('880') && digits.length === 13) {
    normalized = `0${digits.slice(3)}`;
  } else if (digits.startsWith('1') && digits.length === 10) {
    normalized = `0${digits}`;
  }

  if (!/^01[3-9]\d{8}$/.test(normalized)) {
    throw new CourierError(
      'Invalid Bangladeshi recipient phone number. Expected 11-digit format (e.g. 017XXXXXXXX).',
      { statusCode: 400, code: 'INVALID_PHONE' }
    );
  }
  return normalized;
}

/**
 * Derive a 32-byte AES-256 key from COURIER_ENCRYPTION_KEY or JWT_SECRET.
 */
function getEncryptionKey() {
  const secret =
    process.env.COURIER_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'clothmart-dev-courier-key-change-in-prod';
  return crypto.createHash('sha256').update(String(secret)).digest();
}

export function encryptSecret(plainText) {
  if (!plainText) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(value) {
  if (!value || typeof value !== 'string') return '';
  if (!value.startsWith('enc:v1:')) return value;
  const parts = value.split(':');
  if (parts.length !== 5) return '';
  const [, , ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function maskSecret(value) {
  if (!value) return '';
  const str = String(value);
  if (str.length <= 4) return '••••';
  return `${'•'.repeat(Math.min(10, str.length - 4))}${str.slice(-4)}`;
}

export function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Base class defining the common interface every courier provider must implement.
 */
export class BaseCourierProvider {
  constructor(providerName, config = {}) {
    this.providerName = providerName;
    this.environment = config.environment || 'SANDBOX';
    this.credentials = config.credentials || {};
  }

  async authenticate() {
    throw new Error('authenticate() must be implemented by provider');
  }

  async testConnection() {
    throw new Error('testConnection() must be implemented by provider');
  }

  async createShipment(_payload) {
    throw new Error('createShipment() must be implemented by provider');
  }

  async trackShipment(_identifier) {
    throw new Error('trackShipment() must be implemented by provider');
  }

  async getDeliveryStatus(identifier) {
    return this.trackShipment(identifier);
  }

  async calculateDeliveryCharge(_params) {
    return {
      supported: false,
      message: `${this.providerName} does not support live rate calculation via this API.`,
    };
  }

  async cancelShipment(_consignmentId) {
    return {
      supported: false,
      message: `${this.providerName} does not support shipment cancellation via this API.`,
    };
  }

  verifyWebhook(_req) {
    throw new Error('verifyWebhook() must be implemented by provider');
  }

  normalizeStatus(_rawStatus) {
    return 'PENDING';
  }
}
