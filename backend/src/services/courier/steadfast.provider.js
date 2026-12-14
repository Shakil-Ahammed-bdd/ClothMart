// backend/src/services/courier/steadfast.provider.js
// Official Steadfast Courier (Packzy API v1) provider implementation.
// Docs: https://portal.packzy.com/api/v1

import {
  BaseCourierProvider,
  CourierError,
  normalizeBdPhone,
  timingSafeEqualStr,
} from './courierInterface.js';

const DEFAULT_BASE_URL = 'https://portal.packzy.com/api/v1';

const STEADFAST_STATUS_MAP = {
  in_review: 'BOOKED',
  pending: 'BOOKED',
  hold: 'IN_TRANSIT',
  pickup_requested: 'BOOKED',
  picked: 'PICKED_UP',
  picked_up: 'PICKED_UP',
  in_transit: 'IN_TRANSIT',
  out_for_delivery: 'OUT_FOR_DELIVERY',
  delivered: 'DELIVERED',
  delivered_approval_pending: 'DELIVERED',
  partial_delivered: 'DELIVERED',
  partial_delivery: 'DELIVERED',
  partial_delivered_approval_pending: 'DELIVERED',
  cancelled: 'CANCELLED',
  cancelled_approval_pending: 'CANCELLED',
  returned: 'RETURNED',
  return: 'RETURNED',
  unknown: 'IN_TRANSIT',
  unknown_approval_pending: 'IN_TRANSIT',
};

export class SteadfastProvider extends BaseCourierProvider {
  constructor(config = {}) {
    super('STEADFAST', config);
    this.baseUrl = (
      config.baseUrl ||
      (this.environment === 'SANDBOX'
        ? process.env.STEADFAST_SANDBOX_BASE_URL
        : process.env.STEADFAST_PROD_BASE_URL) ||
      process.env.STEADFAST_BASE_URL ||
      DEFAULT_BASE_URL
    ).replace(/\/+$/, '');
  }

  getHeaders() {
    const { apiKey, secretKey } = this.credentials;
    if (!apiKey || !secretKey) {
      throw new CourierError(
        'Steadfast API Key and Secret Key are not configured.',
        { provider: 'STEADFAST', statusCode: 400, code: 'MISSING_CREDENTIALS' }
      );
    }
    return {
      'Api-Key': apiKey,
      'Secret-Key': secretKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
  }

  async request(path, options = {}) {
    const url = `${this.baseUrl}${path}`;
    const headers = this.getHeaders();

    let res;
    let data = null;
    try {
      res = await fetch(url, {
        ...options,
        headers: { ...headers, ...(options.headers || {}) },
        signal: AbortSignal.timeout(15000),
      });
      const text = await res.text();
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = { rawText: text };
      }
    } catch (err) {
      throw new CourierError(
        `Unable to reach Steadfast API: ${err.message}`,
        { provider: 'STEADFAST', statusCode: 502, code: 'NETWORK_ERROR', rawError: err.message }
      );
    }

    if (!res.ok || (data && typeof data.status === 'number' && data.status >= 400)) {
      const msg =
        data?.message ||
        (data?.errors ? JSON.stringify(data.errors) : null) ||
        `Steadfast API responded with HTTP ${res.status}`;
      throw new CourierError(msg, {
        provider: 'STEADFAST',
        statusCode: res.status === 401 || res.status === 403 ? 401 : 502,
        code: 'PROVIDER_API_ERROR',
        rawError: data,
      });
    }

    return data;
  }

  async authenticate() {
    return this.testConnection();
  }

  async testConnection() {
    const data = await this.request('/get_balance', { method: 'GET' });
    return {
      ok: true,
      provider: 'STEADFAST',
      environment: this.environment,
      balance: data?.current_balance ?? null,
      message: `Connected to Steadfast (${this.environment}). Current balance: ৳${data?.current_balance ?? 0}`,
      raw: data,
    };
  }

  async createShipment(payload) {
    const recipientPhone = normalizeBdPhone(payload.recipientPhone);
    const recipientName = String(payload.recipientName || '').trim().slice(0, 100);
    const recipientAddress = String(payload.recipientAddress || '').trim().slice(0, 250);
    const invoice = String(payload.merchantOrderId || '').trim();
    const codAmount = Math.max(0, Number(payload.codAmount || 0));

    if (!recipientName || !recipientAddress || !invoice) {
      throw new CourierError(
        'Recipient name, full delivery address, and invoice reference are required for Steadfast.',
        { provider: 'STEADFAST', statusCode: 400, code: 'VALIDATION_ERROR' }
      );
    }

    const requestBody = {
      invoice,
      recipient_name: recipientName,
      recipient_phone: recipientPhone,
      recipient_address: recipientAddress,
      cod_amount: codAmount,
      note: payload.deliveryInstructions
        ? String(payload.deliveryInstructions).trim().slice(0, 250)
        : payload.itemDescription
        ? String(payload.itemDescription).trim().slice(0, 250)
        : undefined,
    };

    const data = await this.request('/create_order', {
      method: 'POST',
      body: JSON.stringify(requestBody),
    });

    const consignment = data?.consignment || data;
    const consignmentId = consignment?.consignment_id ? String(consignment.consignment_id) : null;
    const trackingCode = consignment?.tracking_code ? String(consignment.tracking_code) : consignmentId;
    const rawStatus = consignment?.status || 'in_review';

    return {
      consignmentId,
      trackingCode,
      trackingUrl: trackingCode ? `https://steadfast.com.bd/t/${trackingCode}` : null,
      providerStatus: rawStatus,
      normalizedStatus: this.normalizeStatus(rawStatus),
      deliveryFee: consignment?.delivery_charge != null ? Number(consignment.delivery_charge) : null,
      rawRequest: requestBody,
      rawResponse: data,
    };
  }

  async trackShipment({ consignmentId, trackingCode, merchantOrderId }) {
    let path;
    if (consignmentId) {
      path = `/status_by_cid/${encodeURIComponent(consignmentId)}`;
    } else if (trackingCode) {
      path = `/status_by_trackingcode/${encodeURIComponent(trackingCode)}`;
    } else if (merchantOrderId) {
      path = `/status_by_invoice/${encodeURIComponent(merchantOrderId)}`;
    } else {
      throw new CourierError('Consignment ID, tracking code, or invoice is required.', {
        provider: 'STEADFAST',
        statusCode: 400,
        code: 'VALIDATION_ERROR',
      });
    }

    const data = await this.request(path, { method: 'GET' });
    const rawStatus = data?.delivery_status || data?.status || 'pending';
    return {
      providerStatus: String(rawStatus),
      normalizedStatus: this.normalizeStatus(rawStatus),
      rawResponse: data,
    };
  }

  normalizeStatus(rawStatus) {
    const key = String(rawStatus || '')
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, '_');
    return STEADFAST_STATUS_MAP[key] || 'IN_TRANSIT';
  }

  verifyWebhook(req) {
    const expectedToken =
      this.credentials.webhookToken || process.env.STEADFAST_WEBHOOK_TOKEN || '';
    const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    const valid = Boolean(expectedToken && bearerToken && timingSafeEqualStr(bearerToken, expectedToken));
    const body = req.body || {};
    const rawStatus = body.status || body.delivery_status || null;

    return {
      valid,
      isHandshake: false,
      eventType: body.notification_type || 'delivery_status',
      consignmentId: body.consignment_id != null ? String(body.consignment_id) : null,
      merchantOrderId: body.invoice ? String(body.invoice) : null,
      providerStatus: rawStatus ? String(rawStatus) : null,
      normalizedStatus: rawStatus ? this.normalizeStatus(rawStatus) : null,
      deliveryFee: body.delivery_charge != null ? Number(body.delivery_charge) : null,
      trackingMessage: body.tracking_message || null,
      updatedAt: body.updated_at || null,
    };
  }
}
