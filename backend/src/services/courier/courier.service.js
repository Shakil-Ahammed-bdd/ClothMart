// backend/src/services/courier/courier.service.js
// Unified Courier Orchestration Service: credentials management, shipment booking,
// status synchronization, webhook processing, and customer/admin tracking queries.

import crypto from 'crypto';
import prisma from '../../config/prismaClient.js';
import { createNotification } from '../notification.service.js';
import {
  COURIER_PROVIDERS,
  CourierError,
  NORMALIZED_TO_DELIVERY_STATUS,
  STATUS_LABELS,
  decryptSecret,
  encryptSecret,
  maskSecret,
  normalizeBdPhone,
} from './courierInterface.js';
import { SteadfastProvider } from './steadfast.provider.js';
import { PathaoProvider } from './pathao.provider.js';

function assertProvider(providerName) {
  const upper = String(providerName || '').trim().toUpperCase();
  if (!COURIER_PROVIDERS.includes(upper)) {
    throw new CourierError(`Unsupported courier provider "${providerName}". Supported: STEADFAST, PATHAO.`, {
      statusCode: 400,
      code: 'INVALID_PROVIDER',
    });
  }
  return upper;
}

function getEnvDefaults(provider) {
  if (provider === 'STEADFAST') {
    return {
      environment: (process.env.STEADFAST_ENV || 'SANDBOX').toUpperCase() === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX',
      credentials: {
        apiKey: process.env.STEADFAST_API_KEY || '',
        secretKey: process.env.STEADFAST_SECRET_KEY || '',
        webhookToken: process.env.STEADFAST_WEBHOOK_TOKEN || '',
      },
      defaultPickupStoreId: null,
    };
  }
  return {
    environment: (process.env.PATHAO_ENV || 'SANDBOX').toUpperCase() === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX',
    credentials: {
      clientId: process.env.PATHAO_CLIENT_ID || '',
      clientSecret: process.env.PATHAO_CLIENT_SECRET || '',
      username: process.env.PATHAO_USERNAME || '',
      password: process.env.PATHAO_PASSWORD || '',
      storeId: process.env.PATHAO_STORE_ID || '',
      webhookSecret: process.env.PATHAO_WEBHOOK_SECRET || '',
    },
    defaultPickupStoreId: process.env.PATHAO_STORE_ID || null,
  };
}

function decryptStoredCredentials(rawCreds = {}) {
  const out = {};
  for (const [k, v] of Object.entries(rawCreds || {})) {
    out[k] = typeof v === 'string' ? decryptSecret(v) : v;
  }
  return out;
}

export async function resolveProviderConfig(providerName) {
  const provider = assertProvider(providerName);
  const envDefaults = getEnvDefaults(provider);
  const row = await prisma.courierConfig.findUnique({ where: { provider } });

  const dbCreds = row ? decryptStoredCredentials(row.credentials) : {};
  const mergedCreds = { ...envDefaults.credentials };
  for (const [k, v] of Object.entries(dbCreds)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      mergedCreds[k] = String(v).trim();
    }
  }

  const hasDbCreds = Object.values(dbCreds).some((v) => v && String(v).trim() !== '');
  const hasEnvCreds = Object.values(envDefaults.credentials).some((v) => v && String(v).trim() !== '');

  return {
    provider,
    isEnabled: row ? row.isEnabled : hasEnvCreds,
    environment: row ? row.environment : envDefaults.environment,
    credentials: mergedCreds,
    defaultPickupStoreId: row?.defaultPickupStoreId || mergedCreds.storeId || envDefaults.defaultPickupStoreId,
    lastTestedAt: row?.lastTestedAt || null,
    lastTestStatus: row?.lastTestStatus || null,
    lastTestMessage: row?.lastTestMessage || null,
    source: hasDbCreds ? 'DATABASE' : hasEnvCreds ? 'ENV' : 'UNCONFIGURED',
  };
}

export function instantiateProvider(providerName, config) {
  const provider = assertProvider(providerName);
  if (provider === 'STEADFAST') return new SteadfastProvider(config);
  return new PathaoProvider(config);
}

/**
 * Return masked courier settings for Admin UI (never exposes full secrets).
 */
export async function getAdminCourierConfigs() {
  const configs = await Promise.all(COURIER_PROVIDERS.map((p) => resolveProviderConfig(p)));
  return configs.map((cfg) => {
    if (cfg.provider === 'STEADFAST') {
      return {
        provider: cfg.provider,
        isEnabled: cfg.isEnabled,
        environment: cfg.environment,
        source: cfg.source,
        lastTestedAt: cfg.lastTestedAt,
        lastTestStatus: cfg.lastTestStatus,
        lastTestMessage: cfg.lastTestMessage,
        maskedCredentials: {
          apiKey: maskSecret(cfg.credentials.apiKey),
          secretKey: maskSecret(cfg.credentials.secretKey),
          webhookToken: maskSecret(cfg.credentials.webhookToken),
        },
        configuredFields: {
          apiKey: Boolean(cfg.credentials.apiKey),
          secretKey: Boolean(cfg.credentials.secretKey),
          webhookToken: Boolean(cfg.credentials.webhookToken),
        },
      };
    }

    return {
      provider: cfg.provider,
      isEnabled: cfg.isEnabled,
      environment: cfg.environment,
      source: cfg.source,
      defaultPickupStoreId: cfg.defaultPickupStoreId || '',
      lastTestedAt: cfg.lastTestedAt,
      lastTestStatus: cfg.lastTestStatus,
      lastTestMessage: cfg.lastTestMessage,
      maskedCredentials: {
        clientId: maskSecret(cfg.credentials.clientId),
        clientSecret: maskSecret(cfg.credentials.clientSecret),
        username: cfg.credentials.username || '',
        password: maskSecret(cfg.credentials.password),
        storeId: cfg.credentials.storeId || cfg.defaultPickupStoreId || '',
        webhookSecret: maskSecret(cfg.credentials.webhookSecret),
      },
      configuredFields: {
        clientId: Boolean(cfg.credentials.clientId),
        clientSecret: Boolean(cfg.credentials.clientSecret),
        username: Boolean(cfg.credentials.username),
        password: Boolean(cfg.credentials.password),
        storeId: Boolean(cfg.credentials.storeId || cfg.defaultPickupStoreId),
        webhookSecret: Boolean(cfg.credentials.webhookSecret),
      },
    };
  });
}

/**
 * Update courier provider credentials and mode (encrypting secrets at rest).
 */
export async function updateAdminCourierConfig(providerName, payload = {}, adminUser) {
  const provider = assertProvider(providerName);
  const existing = await prisma.courierConfig.findUnique({ where: { provider } });
  const existingDecrypted = existing ? decryptStoredCredentials(existing.credentials) : {};

  const environment =
    String(payload.environment || existing?.environment || 'SANDBOX').toUpperCase() === 'PRODUCTION'
      ? 'PRODUCTION'
      : 'SANDBOX';
  const isEnabled = payload.isEnabled !== undefined ? Boolean(payload.isEnabled) : existing?.isEnabled ?? true;

  const incoming = payload.credentials || {};
  const secretFields =
    provider === 'STEADFAST'
      ? ['apiKey', 'secretKey', 'webhookToken']
      : ['clientId', 'clientSecret', 'password', 'webhookSecret'];
  const plainFields = provider === 'STEADFAST' ? [] : ['username', 'storeId'];

  const nextEncrypted = { ...(existing?.credentials || {}) };

  for (const field of secretFields) {
    const val = incoming[field];
    if (val !== undefined && val !== null) {
      const trimmed = String(val).trim();
      // Only overwrite if admin typed a new non-masked value; empty string clears if explicitly passed as clear flag
      if (trimmed && !trimmed.includes('•')) {
        nextEncrypted[field] = encryptSecret(trimmed);
      }
    } else if (existingDecrypted[field] && !nextEncrypted[field]) {
      nextEncrypted[field] = encryptSecret(existingDecrypted[field]);
    }
  }

  for (const field of plainFields) {
    if (incoming[field] !== undefined) {
      nextEncrypted[field] = String(incoming[field] || '').trim();
    }
  }

  const defaultPickupStoreId =
    provider === 'PATHAO'
      ? String(payload.defaultPickupStoreId ?? incoming.storeId ?? existing?.defaultPickupStoreId ?? '').trim() || null
      : null;

  await prisma.courierConfig.upsert({
    where: { provider },
    update: {
      isEnabled,
      environment,
      credentials: nextEncrypted,
      defaultPickupStoreId,
      updatedById: adminUser?.id || null,
    },
    create: {
      provider,
      isEnabled,
      environment,
      credentials: nextEncrypted,
      defaultPickupStoreId,
      updatedById: adminUser?.id || null,
    },
  });

  await prisma.auditLog.create({
    data: {
      adminId: adminUser?.id || null,
      action: 'COURIER_CONFIG_UPDATED',
      entityType: 'CourierConfig',
      entityId: provider,
      details: { provider, environment, isEnabled },
    },
  });

  const all = await getAdminCourierConfigs();
  return all.find((c) => c.provider === provider);
}

/**
 * Test courier API authentication / connection using stored or env credentials.
 */
export async function testCourierConnection(providerName, adminUser) {
  const provider = assertProvider(providerName);
  const cfg = await resolveProviderConfig(provider);
  const client = instantiateProvider(provider, cfg);

  let result;
  let testStatus = 'SUCCESS';
  let testMessage = '';
  try {
    result = await client.testConnection();
    testMessage = result.message;
  } catch (err) {
    testStatus = 'FAILED';
    testMessage = err.message;
    await prisma.courierConfig.upsert({
      where: { provider },
      update: { lastTestedAt: new Date(), lastTestStatus: testStatus, lastTestMessage: testMessage },
      create: {
        provider,
        isEnabled: cfg.isEnabled,
        environment: cfg.environment,
        credentials: {},
        lastTestedAt: new Date(),
        lastTestStatus: testStatus,
        lastTestMessage: testMessage,
        updatedById: adminUser?.id || null,
      },
    });
    throw err;
  }

  await prisma.courierConfig.upsert({
    where: { provider },
    update: { lastTestedAt: new Date(), lastTestStatus: testStatus, lastTestMessage: testMessage },
    create: {
      provider,
      isEnabled: cfg.isEnabled,
      environment: cfg.environment,
      credentials: {},
      lastTestedAt: new Date(),
      lastTestStatus: testStatus,
      lastTestMessage: testMessage,
      updatedById: adminUser?.id || null,
    },
  });

  return result;
}

/**
 * Extract & validate recipient contact + full address from Order.shippingAddress.
 */
function extractRecipientDetails(order) {
  const addr = order.shippingAddress || {};
  const recipientName = String(addr.name || addr.fullName || order.user?.name || '').trim();
  const recipientPhone = normalizeBdPhone(addr.phone || order.user?.phone || '');
  const addressParts = [addr.street || addr.address, addr.area, addr.city, addr.district, addr.postalCode]
    .map((p) => String(p || '').trim())
    .filter(Boolean);
  const recipientAddress = addressParts.join(', ');

  if (!recipientName || recipientName.length < 2) {
    throw new CourierError('Order is missing a valid recipient name.', {
      statusCode: 400,
      code: 'INVALID_RECIPIENT',
    });
  }
  if (!recipientAddress || recipientAddress.length < 10) {
    throw new CourierError('Order delivery address is incomplete (minimum 10 characters required).', {
      statusCode: 400,
      code: 'INVALID_ADDRESS',
    });
  }

  return { recipientName, recipientPhone, recipientAddress };
}

/**
 * Create a courier shipment for a Retail or Wholesale order.
 */
export async function createShipmentForOrder(
  orderId,
  {
    provider: providerInput,
    parcelWeight = 0.5,
    itemDescription,
    deliveryInstructions,
    pickupStoreId,
    deliveryType = 48,
    allowRetry = false,
  } = {},
  adminUser
) {
  const id = parseInt(orderId, 10);
  if (Number.isNaN(id)) {
    throw new CourierError('Invalid order ID.', { statusCode: 400, code: 'INVALID_ORDER_ID' });
  }

  const provider = assertProvider(providerInput);
  const cfg = await resolveProviderConfig(provider);
  if (!cfg.isEnabled && cfg.source === 'UNCONFIGURED') {
    throw new CourierError(
      `${provider} courier is not configured yet. Please add API credentials in Admin → Settings → Courier Integration.`,
      { provider, statusCode: 400, code: 'COURIER_NOT_CONFIGURED' }
    );
  }

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, phone: true, email: true } },
      items: true,
      shipments: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!order) {
    throw new CourierError('Order not found.', { statusCode: 404, code: 'ORDER_NOT_FOUND' });
  }

  if (order.status === 'CANCELLED') {
    throw new CourierError('Cannot book a shipment for a cancelled order.', {
      statusCode: 400,
      code: 'ORDER_CANCELLED',
    });
  }

  if (order.status === 'DELIVERED') {
    throw new CourierError('Order is already marked as delivered.', {
      statusCode: 400,
      code: 'ORDER_DELIVERED',
    });
  }

  const existingActive = order.shipments.find(
    (s) => s.isActive && !['CANCELLED', 'DELIVERY_FAILED'].includes(s.status)
  );
  if (existingActive && !allowRetry) {
    throw new CourierError(
      `Order #${order.id} already has an active ${existingActive.provider} shipment (Consignment: ${
        existingActive.consignmentId || existingActive.merchantOrderId
      }).`,
      { statusCode: 409, code: 'DUPLICATE_SHIPMENT' }
    );
  }

  const { recipientName, recipientPhone, recipientAddress } = extractRecipientDetails(order);

  // Accurate COD amount calculation (do not alter order.totalAmount or deduct inventory)
  const codAmount = order.paymentMethod === 'CASH_ON_DELIVERY' ? Number(order.totalAmount) : 0;
  const totalQty = order.items.reduce((acc, it) => acc + (Number(it.quantity) || 1), 0) || 1;
  const defaultDesc = order.items
    .map((it) => `${it.productName} (${it.variantSize}/${it.variantColor}) x${it.quantity}`)
    .join(', ')
    .slice(0, 240);

  const attemptCount = order.shipments.length + 1;
  const merchantOrderId =
    attemptCount === 1 ? `CM-${order.orderType}-${order.id}` : `CM-${order.orderType}-${order.id}-R${attemptCount}`;

  const effectiveStoreId = pickupStoreId || cfg.defaultPickupStoreId || cfg.credentials?.storeId || null;
  const client = instantiateProvider(provider, cfg);

  const bookingPayload = {
    merchantOrderId,
    recipientName,
    recipientPhone,
    recipientAddress,
    codAmount,
    parcelWeight: Number(parcelWeight) || 0.5,
    quantity: totalQty,
    itemDescription: (itemDescription || defaultDesc || `ClothMart Order #${order.id}`).trim(),
    deliveryInstructions: (deliveryInstructions || order.deliveryNotes || order.notes || '').trim(),
    pickupStoreId: effectiveStoreId,
    deliveryType,
  };

  let providerRes;
  try {
    providerRes = await client.createShipment(bookingPayload);
  } catch (err) {
    // Record failed attempt in DB for auditability and retry support
    await prisma.shipment.create({
      data: {
        orderId: order.id,
        provider,
        environment: cfg.environment,
        merchantOrderId,
        status: 'DELIVERY_FAILED',
        providerStatus: 'BOOKING_FAILED',
        codAmount,
        parcelWeight: bookingPayload.parcelWeight,
        itemDescription: bookingPayload.itemDescription,
        quantity: bookingPayload.quantity,
        recipientName,
        recipientPhone,
        recipientAddress,
        deliveryInstructions: bookingPayload.deliveryInstructions || null,
        pickupStoreId: effectiveStoreId ? String(effectiveStoreId) : null,
        rawRequest: bookingPayload,
        rawResponse: err.rawError || { message: err.message },
        errorMessage: err.message,
        isActive: false,
        bookedById: adminUser?.id || null,
      },
    });
    throw err;
  }

  const now = new Date();
  const shipment = await prisma.$transaction(async (tx) => {
    if (existingActive && allowRetry) {
      await tx.shipment.update({
        where: { id: existingActive.id },
        data: { isActive: false },
      });
    }

    const created = await tx.shipment.create({
      data: {
        orderId: order.id,
        provider,
        environment: cfg.environment,
        consignmentId: providerRes.consignmentId,
        trackingCode: providerRes.trackingCode,
        trackingUrl: providerRes.trackingUrl,
        merchantOrderId,
        status: providerRes.normalizedStatus || 'BOOKED',
        providerStatus: providerRes.providerStatus || 'Booked',
        codAmount,
        deliveryFee: providerRes.deliveryFee,
        parcelWeight: bookingPayload.parcelWeight,
        itemDescription: bookingPayload.itemDescription,
        quantity: bookingPayload.quantity,
        recipientName,
        recipientPhone,
        recipientAddress,
        deliveryInstructions: bookingPayload.deliveryInstructions || null,
        pickupStoreId: effectiveStoreId ? String(effectiveStoreId) : null,
        rawRequest: providerRes.rawRequest || bookingPayload,
        rawResponse: providerRes.rawResponse || null,
        isActive: true,
        bookedById: adminUser?.id || null,
        bookedAt: now,
        lastSyncedAt: now,
      },
    });

    await tx.shipmentStatusHistory.create({
      data: {
        shipmentId: created.id,
        status: created.status,
        providerStatus: created.providerStatus,
        message: `Shipment booked with ${provider} (${cfg.environment}). Consignment: ${
          created.consignmentId || created.trackingCode || merchantOrderId
        }`,
        source: 'BOOKING',
        rawPayload: providerRes.rawResponse || null,
        changedById: adminUser?.id || null,
      },
    });

    // Update order tracking metadata without prematurely marking DELIVERED or touching inventory
    const nextOrderStatus = ['PENDING', 'CONFIRMED'].includes(order.status) ? 'PROCESSING' : order.status;
    const nextDeliveryStatus = ['PENDING', 'CONFIRMED', 'PROCESSING'].includes(order.deliveryStatus)
      ? 'READY_FOR_DISPATCH'
      : order.deliveryStatus;

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: nextOrderStatus,
        deliveryStatus: nextDeliveryStatus,
        deliveryPartner: provider,
        trackingNumber: created.trackingCode || created.consignmentId,
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        status: nextOrderStatus,
        deliveryStatus: nextDeliveryStatus,
        notes: `Courier shipment booked via ${provider}. Tracking: ${
          created.trackingCode || created.consignmentId || merchantOrderId
        }`,
        changedById: adminUser?.id || null,
      },
    });

    await tx.auditLog.create({
      data: {
        adminId: adminUser?.id || null,
        action: 'SHIPMENT_BOOKED',
        entityType: 'Shipment',
        entityId: String(created.id),
        details: {
          orderId: order.id,
          orderType: order.orderType,
          provider,
          environment: cfg.environment,
          consignmentId: created.consignmentId,
          trackingCode: created.trackingCode,
          codAmount,
        },
      },
    });

    return tx.shipment.findUnique({
      where: { id: created.id },
      include: { statusHistory: { orderBy: { createdAt: 'desc' } } },
    });
  });

  await createNotification(order.userId, {
    title: `Order #${order.id} Courier Booked (${provider})`,
    message: `Your ${order.orderType.toLowerCase()} order #${order.id} has been booked with ${provider}. Tracking: ${
      shipment.trackingCode || shipment.consignmentId
    }.`,
    type: 'INFO',
    link: order.orderType === 'WHOLESALE' ? '/wholesale/dashboard' : `/track-order?orderId=${order.id}`,
  });

  return shipment;
}

/**
 * Apply a normalized status update to a Shipment + sync parent Order safely.
 */
async function applyShipmentStatusUpdate(
  shipment,
  { normalizedStatus, providerStatus, deliveryFee, message, source, rawPayload, changedById = null }
) {
  const nextStatus = normalizedStatus || shipment.status;
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const updatedShipment = await tx.shipment.update({
      where: { id: shipment.id },
      data: {
        status: nextStatus,
        providerStatus: providerStatus || shipment.providerStatus,
        ...(deliveryFee !== undefined && deliveryFee !== null ? { deliveryFee } : {}),
        lastSyncedAt: now,
      },
    });

    const statusChanged = nextStatus !== shipment.status || providerStatus !== shipment.providerStatus;
    if (statusChanged || source === 'MANUAL_SYNC') {
      await tx.shipmentStatusHistory.create({
        data: {
          shipmentId: shipment.id,
          status: nextStatus,
          providerStatus: providerStatus || shipment.providerStatus,
          message: message || `Status synced: ${STATUS_LABELS[nextStatus] || nextStatus}`,
          source,
          rawPayload: rawPayload || null,
          changedById,
        },
      });
    }

    const order = await tx.order.findUnique({ where: { id: shipment.orderId } });
    if (order && !['DELIVERED', 'CANCELLED'].includes(order.status)) {
      const mappedDelivery = NORMALIZED_TO_DELIVERY_STATUS[nextStatus] || order.deliveryStatus;
      let nextOrderStatus = order.status;
      if (['PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(nextStatus)) {
        nextOrderStatus = 'SHIPPED';
      } else if (nextStatus === 'DELIVERED') {
        nextOrderStatus = 'DELIVERED';
      }

      const orderUpdateData = {
        deliveryStatus: mappedDelivery,
        status: nextOrderStatus,
        ...(['PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(nextStatus) && !order.dispatchedAt
          ? { dispatchedAt: now }
          : {}),
        ...(nextStatus === 'DELIVERED' && !order.deliveredAt ? { deliveredAt: now } : {}),
      };

      await tx.order.update({ where: { id: order.id }, data: orderUpdateData });

      if (mappedDelivery !== order.deliveryStatus || nextOrderStatus !== order.status) {
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            status: nextOrderStatus,
            deliveryStatus: mappedDelivery,
            notes: `${shipment.provider} update (${source}): ${providerStatus || nextStatus}`,
            changedById,
          },
        });
      }
    }

    return tx.shipment.findUnique({
      where: { id: updatedShipment.id },
      include: { statusHistory: { orderBy: { createdAt: 'desc' } } },
    });
  });
}

/**
 * Manually refresh live tracking status from the courier API.
 */
export async function syncShipmentStatus(shipmentId, actorUser = null) {
  const id = parseInt(shipmentId, 10);
  if (Number.isNaN(id)) {
    throw new CourierError('Invalid shipment ID.', { statusCode: 400, code: 'INVALID_ID' });
  }

  const shipment = await prisma.shipment.findUnique({ where: { id } });
  if (!shipment) {
    throw new CourierError('Shipment not found.', { statusCode: 404, code: 'NOT_FOUND' });
  }

  const cfg = await resolveProviderConfig(shipment.provider);
  const client = instantiateProvider(shipment.provider, cfg);
  const live = await client.trackShipment({
    consignmentId: shipment.consignmentId,
    trackingCode: shipment.trackingCode,
    merchantOrderId: shipment.merchantOrderId,
  });

  return applyShipmentStatusUpdate(shipment, {
    normalizedStatus: live.normalizedStatus,
    providerStatus: live.providerStatus,
    message: `Manual refresh: ${live.providerStatus}`,
    source: 'MANUAL_SYNC',
    rawPayload: live.rawResponse,
    changedById: actorUser?.id || null,
  });
}

/**
 * Process incoming webhook from Steadfast or Pathao with signature validation & deduplication.
 */
export async function processWebhook(providerName, req) {
  const provider = assertProvider(providerName);
  const cfg = await resolveProviderConfig(provider);
  const client = instantiateProvider(provider, cfg);
  const parsed = client.verifyWebhook(req);

  if (parsed.isHandshake && parsed.valid) {
    return {
      statusCode: 202,
      headers: parsed.responseHeaders || {},
      body: { success: true, message: 'Webhook integration verified.' },
    };
  }

  if (!parsed.valid) {
    await prisma.courierWebhookEvent.create({
      data: {
        provider,
        eventKey: `invalid:${provider}:${Date.now()}:${crypto.randomBytes(4).toString('hex')}`,
        consignmentId: parsed.consignmentId,
        merchantOrderId: parsed.merchantOrderId,
        eventType: parsed.eventType,
        providerStatus: parsed.providerStatus,
        normalizedStatus: parsed.normalizedStatus,
        signatureValid: false,
        processed: false,
        processingError: 'Invalid webhook signature or bearer token.',
        payload: req.body || {},
      },
    });
    throw new CourierError('Invalid webhook signature or authorization token.', {
      provider,
      statusCode: 401,
      code: 'INVALID_WEBHOOK_SIGNATURE',
    });
  }

  const keySource = JSON.stringify({
    provider,
    consignmentId: parsed.consignmentId,
    merchantOrderId: parsed.merchantOrderId,
    providerStatus: parsed.providerStatus,
    updatedAt: parsed.updatedAt || '',
    eventType: parsed.eventType || '',
  });
  const eventKey = crypto.createHash('sha256').update(keySource).digest('hex');

  const existingEvent = await prisma.courierWebhookEvent.findUnique({ where: { eventKey } });
  if (existingEvent) {
    return {
      statusCode: 200,
      headers: parsed.responseHeaders || {},
      body: { success: true, duplicate: true, message: 'Webhook event already processed.' },
    };
  }

  let shipment = null;
  if (parsed.consignmentId) {
    shipment = await prisma.shipment.findFirst({
      where: { provider, consignmentId: parsed.consignmentId },
    });
  }
  if (!shipment && parsed.merchantOrderId) {
    shipment = await prisma.shipment.findUnique({
      where: { merchantOrderId: parsed.merchantOrderId },
    });
  }

  const webhookRow = await prisma.courierWebhookEvent.create({
    data: {
      provider,
      eventKey,
      consignmentId: parsed.consignmentId,
      merchantOrderId: parsed.merchantOrderId,
      shipmentId: shipment?.id || null,
      eventType: parsed.eventType,
      providerStatus: parsed.providerStatus,
      normalizedStatus: parsed.normalizedStatus,
      signatureValid: true,
      processed: false,
      payload: req.body || {},
    },
  });

  if (!shipment) {
    await prisma.courierWebhookEvent.update({
      where: { id: webhookRow.id },
      data: { processingError: 'Matching shipment not found in database.' },
    });
    return {
      statusCode: 200,
      headers: parsed.responseHeaders || {},
      body: { success: true, matched: false, message: 'Event recorded; no matching shipment found.' },
    };
  }

  await applyShipmentStatusUpdate(shipment, {
    normalizedStatus: parsed.normalizedStatus || shipment.status,
    providerStatus: parsed.providerStatus,
    deliveryFee: parsed.deliveryFee,
    message: parsed.trackingMessage || `Webhook update: ${parsed.providerStatus}`,
    source: 'WEBHOOK',
    rawPayload: req.body || {},
  });

  await prisma.courierWebhookEvent.update({
    where: { id: webhookRow.id },
    data: { processed: true, processedAt: new Date() },
  });

  return {
    statusCode: 200,
    headers: parsed.responseHeaders || {},
    body: { success: true, matched: true, shipmentId: shipment.id },
  };
}

export async function getOrderShipmentsForAdmin(orderId) {
  const id = parseInt(orderId, 10);
  if (Number.isNaN(id)) {
    throw new CourierError('Invalid order ID.', { statusCode: 400, code: 'INVALID_ORDER_ID' });
  }

  return prisma.shipment.findMany({
    where: { orderId: id },
    orderBy: { createdAt: 'desc' },
    include: {
      statusHistory: { orderBy: { createdAt: 'desc' } },
      bookedBy: { select: { id: true, name: true, email: true } },
    },
  });
}

export async function getCustomerOrderTracking(orderId, user) {
  const id = parseInt(orderId, 10);
  if (Number.isNaN(id)) {
    throw new CourierError('Invalid order ID.', { statusCode: 400, code: 'INVALID_ORDER_ID' });
  }

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      shipments: {
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
        take: 1,
        include: {
          statusHistory: { orderBy: { createdAt: 'desc' } },
        },
      },
    },
  });

  if (!order) {
    throw new CourierError('Order not found.', { statusCode: 404, code: 'ORDER_NOT_FOUND' });
  }

  if (user.role !== 'ADMIN') {
    if (order.userId !== user.id) {
      throw new CourierError('You are not authorized to view this order tracking.', {
        statusCode: 403,
        code: 'FORBIDDEN',
      });
    }
    if (order.orderType === 'WHOLESALE' && user.role !== 'WHOLESALE_CUSTOMER') {
      throw new CourierError('Wholesale customer access required for wholesale order tracking.', {
        statusCode: 403,
        code: 'FORBIDDEN',
      });
    }
  }

  const activeShipment = order.shipments[0] || null;
  return {
    orderId: order.id,
    orderType: order.orderType,
    orderStatus: order.status,
    deliveryStatus: order.deliveryStatus,
    courierProvider: activeShipment?.provider || order.deliveryPartner || null,
    trackingNumber: activeShipment?.trackingCode || activeShipment?.consignmentId || order.trackingNumber || null,
    consignmentId: activeShipment?.consignmentId || null,
    trackingUrl: activeShipment?.trackingUrl || null,
    shipmentStatus: activeShipment?.status || null,
    shipmentStatusLabel: activeShipment ? STATUS_LABELS[activeShipment.status] || activeShipment.status : null,
    providerStatus: activeShipment?.providerStatus || null,
    bookedAt: activeShipment?.bookedAt || null,
    lastSyncedAt: activeShipment?.lastSyncedAt || null,
    statusHistory: activeShipment?.statusHistory || [],
  };
}
