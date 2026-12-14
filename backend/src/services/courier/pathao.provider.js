// backend/src/services/courier/pathao.provider.js
// Official Pathao Courier Merchant API (Aladdin v1) provider implementation.
// Sandbox: https://courier-api-sandbox.pathao.com
// Production: https://api-hermes.pathao.com

import crypto from 'crypto';
import {
  BaseCourierProvider,
  CourierError,
  normalizeBdPhone,
  timingSafeEqualStr,
} from './courierInterface.js';

const SANDBOX_BASE_URL = 'https://courier-api-sandbox.pathao.com';
const PRODUCTION_BASE_URL = 'https://api-hermes.pathao.com';

// In-memory OAuth token cache keyed by `${environment}:${clientId}`
const tokenCache = new Map();

const PATHAO_STATUS_MAP = {
  pending: 'BOOKED',
  pickup_requested: 'BOOKED',
  assigned_for_pickup: 'BOOKED',
  pickup_cancelled: 'CANCELLED',
  picked: 'PICKED_UP',
  picked_up: 'PICKED_UP',
  at_the_sorting_hub: 'IN_TRANSIT',
  in_transit: 'IN_TRANSIT',
  received_at_last_mile_hub: 'IN_TRANSIT',
  assigned_for_delivery: 'OUT_FOR_DELIVERY',
  out_for_delivery: 'OUT_FOR_DELIVERY',
  delivered: 'DELIVERED',
  partial_delivery: 'DELIVERED',
  delivery_failed: 'DELIVERY_FAILED',
  on_hold: 'IN_TRANSIT',
  return: 'RETURNED',
  returned: 'RETURNED',
  paid_return: 'RETURNED',
  exchange: 'RETURNED',
  cancelled: 'CANCELLED',
  order_created: 'BOOKED',
  order_updated: 'BOOKED',
};

export class PathaoProvider extends BaseCourierProvider {
  constructor(config = {}) {
    super('PATHAO', config);
    this.baseUrl = (
      config.baseUrl ||
      (this.environment === 'SANDBOX'
        ? process.env.PATHAO_SANDBOX_BASE_URL || SANDBOX_BASE_URL
        : process.env.PATHAO_PROD_BASE_URL || PRODUCTION_BASE_URL)
    ).replace(/\/+$/, '');
  }

  getCacheKey() {
    return `${this.environment}:${this.credentials.clientId || 'default'}`;
  }

  async authenticate(forceRefresh = false) {
    const { clientId, clientSecret, username, password } = this.credentials;
    if (!clientId || !clientSecret || !username || !password) {
      throw new CourierError(
        'Pathao Client ID, Client Secret, Username, and Password are required.',
        { provider: 'PATHAO', statusCode: 400, code: 'MISSING_CREDENTIALS' }
      );
    }

    const cacheKey = this.getCacheKey();
    const cached = tokenCache.get(cacheKey);
    if (!forceRefresh && cached && cached.expiresAt > Date.now() + 60_000) {
      return cached.accessToken;
    }

    const url = `${this.baseUrl}/aladdin/api/v1/issue-token`;
    let res;
    let data = null;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'password',
          username,
          password,
        }),
        signal: AbortSignal.timeout(15000),
      });
      const text = await res.text();
      data = text ? JSON.parse(text) : null;
    } catch (err) {
      throw new CourierError(`Unable to reach Pathao auth API: ${err.message}`, {
        provider: 'PATHAO',
        statusCode: 502,
        code: 'NETWORK_ERROR',
        rawError: err.message,
      });
    }

    if (!res.ok || !data?.access_token) {
      const msg = data?.message || data?.error_description || `Pathao authentication failed (HTTP ${res.status})`;
      throw new CourierError(msg, {
        provider: 'PATHAO',
        statusCode: 401,
        code: 'AUTH_FAILED',
        rawError: data,
      });
    }

    const expiresInMs = (Number(data.expires_in) || 3600) * 1000;
    tokenCache.set(cacheKey, {
      accessToken: data.access_token,
      expiresAt: Date.now() + expiresInMs,
    });

    return data.access_token;
  }

  async request(path, options = {}, retried = false) {
    const token = await this.authenticate(retried);
    const url = `${this.baseUrl}${path}`;

    let res;
    let data = null;
    try {
      res = await fetch(url, {
        ...options,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(options.headers || {}),
        },
        signal: AbortSignal.timeout(15000),
      });
      const text = await res.text();
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = { rawText: text };
      }
    } catch (err) {
      throw new CourierError(`Unable to reach Pathao API: ${err.message}`, {
        provider: 'PATHAO',
        statusCode: 502,
        code: 'NETWORK_ERROR',
        rawError: err.message,
      });
    }

    if (res.status === 401 && !retried) {
      tokenCache.delete(this.getCacheKey());
      return this.request(path, options, true);
    }

    if (!res.ok || data?.type === 'error') {
      const msg =
        data?.message ||
        (data?.errors ? JSON.stringify(data.errors) : null) ||
        `Pathao API responded with HTTP ${res.status}`;
      throw new CourierError(msg, {
        provider: 'PATHAO',
        statusCode: res.status === 401 || res.status === 403 ? 401 : 502,
        code: 'PROVIDER_API_ERROR',
        rawError: data,
      });
    }

    return data;
  }

  async testConnection() {
    await this.authenticate(true);
    let stores = [];
    try {
      const storesRes = await this.request('/aladdin/api/v1/stores', { method: 'GET' });
      stores = storesRes?.data?.data || storesRes?.data || [];
    } catch {
      // Token succeeded even if store listing endpoint differs on sandbox
    }
    return {
      ok: true,
      provider: 'PATHAO',
      environment: this.environment,
      storesCount: Array.isArray(stores) ? stores.length : 0,
      stores: Array.isArray(stores)
        ? stores.map((s) => ({
            storeId: s.store_id,
            storeName: s.store_name,
            storeAddress: s.store_address,
          }))
        : [],
      message: `Connected to Pathao (${this.environment}). OAuth token issued${
        Array.isArray(stores) && stores.length > 0 ? ` (${stores.length} store(s) found)` : ''
      }.`,
    };
  }

  async createShipment(payload) {
    const storeId = Number(payload.pickupStoreId || this.credentials.storeId);
    if (!storeId || Number.isNaN(storeId)) {
      throw new CourierError('Pathao Store ID is required to create a shipment.', {
        provider: 'PATHAO',
        statusCode: 400,
        code: 'MISSING_STORE_ID',
      });
    }

    const recipientPhone = normalizeBdPhone(payload.recipientPhone);
    const recipientName = String(payload.recipientName || '').trim().slice(0, 100);
    const recipientAddress = String(payload.recipientAddress || '').trim().slice(0, 220);
    if (!recipientName || !recipientAddress || recipientAddress.length < 10) {
      throw new CourierError(
        'Recipient name and a complete delivery address (at least 10 characters) are required for Pathao.',
        { provider: 'PATHAO', statusCode: 400, code: 'VALIDATION_ERROR' }
      );
    }

    const requestBody = {
      store_id: storeId,
      merchant_order_id: String(payload.merchantOrderId || '').trim(),
      recipient_name: recipientName,
      recipient_phone: recipientPhone,
      recipient_address: recipientAddress,
      delivery_type: Number(payload.deliveryType || 48), // 48 = Normal Delivery, 12 = On Demand
      item_type: Number(payload.itemType || 2), // 2 = Parcel
      special_instruction: payload.deliveryInstructions
        ? String(payload.deliveryInstructions).trim().slice(0, 250)
        : 'Handle with care',
      item_quantity: Math.max(1, Number(payload.quantity || 1)),
      item_weight: Math.max(0.5, Number(payload.parcelWeight || 0.5)),
      item_description: String(payload.itemDescription || 'Apparel items').trim().slice(0, 250),
      amount_to_collect: Math.max(0, Math.round(Number(payload.codAmount || 0))),
    };

    if (payload.recipientCity) requestBody.recipient_city = Number(payload.recipientCity);
    if (payload.recipientZone) requestBody.recipient_zone = Number(payload.recipientZone);
    if (payload.recipientArea) requestBody.recipient_area = Number(payload.recipientArea);

    const data = await this.request('/aladdin/api/v1/orders', {
      method: 'POST',
      body: JSON.stringify(requestBody),
    });

    const result = data?.data || data;
    const consignmentId = result?.consignment_id ? String(result.consignment_id) : null;
    const rawStatus = result?.order_status || 'Pending';

    return {
      consignmentId,
      trackingCode: consignmentId,
      trackingUrl: consignmentId
        ? `https://merchant.pathao.com/tracking?consignment_id=${encodeURIComponent(consignmentId)}`
        : null,
      providerStatus: rawStatus,
      normalizedStatus: this.normalizeStatus(rawStatus),
      deliveryFee: result?.delivery_fee != null ? Number(result.delivery_fee) : null,
      rawRequest: requestBody,
      rawResponse: data,
    };
  }

  async trackShipment({ consignmentId }) {
    if (!consignmentId) {
      throw new CourierError('Pathao consignment ID is required to track shipment.', {
        provider: 'PATHAO',
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
    }

    const data = await this.request(
      `/aladdin/api/v1/orders/${encodeURIComponent(consignmentId)}/info`,
      { method: 'GET' }
    );
    const info = data?.data || data;
    const rawStatus = info?.order_status || info?.order_status_slug || 'Pending';

    return {
      providerStatus: String(rawStatus),
      normalizedStatus: this.normalizeStatus(rawStatus),
      rawResponse: data,
    };
  }

  async calculateDeliveryCharge({
    pickupStoreId,
    itemType = 2,
    deliveryType = 48,
    itemWeight = 0.5,
    recipientCity,
    recipientZone,
  }) {
    const storeId = Number(pickupStoreId || this.credentials.storeId);
    if (!storeId || !recipientCity || !recipientZone) {
      throw new CourierError(
        'Store ID, recipient city ID, and recipient zone ID are required for Pathao price calculation.',
        { provider: 'PATHAO', statusCode: 400, code: 'VALIDATION_ERROR' }
      );
    }

    const data = await this.request('/aladdin/api/v1/merchant/price-calculation', {
      method: 'POST',
      body: JSON.stringify({
        store_id: storeId,
        item_type: Number(itemType),
        delivery_type: Number(deliveryType),
        item_weight: Math.max(0.5, Number(itemWeight)),
        recipient_city: Number(recipientCity),
        recipient_zone: Number(recipientZone),
      }),
    });

    return {
      supported: true,
      price: data?.data?.final_price ?? data?.data?.price ?? null,
      rawResponse: data,
    };
  }

  normalizeStatus(rawStatus) {
    const key = String(rawStatus || '')
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, '_');
    return PATHAO_STATUS_MAP[key] || 'IN_TRANSIT';
  }

  verifyWebhook(req) {
    const secret =
      this.credentials.webhookSecret || process.env.PATHAO_WEBHOOK_SECRET || '';
    const signature =
      req.headers?.['x-pathao-signature'] ||
      req.headers?.['X-PATHAO-Signature'] ||
      '';

    let valid = false;
    if (secret && signature) {
      const hmac = crypto
        .createHmac('sha256', secret)
        .update(req.rawBody || JSON.stringify(req.body || {}))
        .digest('hex');
      valid =
        timingSafeEqualStr(signature, secret) ||
        timingSafeEqualStr(signature.toLowerCase(), hmac.toLowerCase());
    }

    const body = req.body || {};
    const isHandshake = body.event === 'webhook_integration';
    const rawStatus = body.order_status || body.order_status_slug || body.event || null;

    return {
      valid,
      isHandshake,
      responseHeaders: secret
        ? { 'X-Pathao-Merchant-Webhook-Integration-Secret': secret }
        : {},
      eventType: body.event || body.order_status_slug || 'order_status',
      consignmentId: body.consignment_id ? String(body.consignment_id) : null,
      merchantOrderId: body.merchant_order_id ? String(body.merchant_order_id) : null,
      providerStatus: rawStatus ? String(rawStatus) : null,
      normalizedStatus: rawStatus && !isHandshake ? this.normalizeStatus(rawStatus) : null,
      deliveryFee: body.delivery_fee != null ? Number(body.delivery_fee) : null,
      trackingMessage: body.reason || body.order_status || null,
      updatedAt: body.updated_at || body.timestamp || null,
    };
  }
}
