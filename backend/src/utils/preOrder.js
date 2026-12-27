// backend/src/utils/preOrder.js
// Centralized Pre-Order parsing, validation, availability, and fulfillment stage helpers.

export const PRE_ORDER_FULFILLMENT_STAGES = [
  { key: 'PRE_ORDER_RECEIVED', label: 'Pre-Order Received', orderStatus: 'PENDING' },
  { key: 'PRE_ORDER_CONFIRMED', label: 'Pre-Order Confirmed', orderStatus: 'CONFIRMED' },
  { key: 'AWAITING_ARRIVAL', label: 'Awaiting Product Arrival', orderStatus: 'CONFIRMED' },
  { key: 'PRODUCT_ARRIVED', label: 'Product Arrived', orderStatus: 'CONFIRMED' },
  { key: 'READY_FOR_SHIPMENT', label: 'Ready for Shipment', orderStatus: 'PROCESSING' },
  { key: 'SHIPPED', label: 'Shipped', orderStatus: 'SHIPPED' },
  { key: 'DELIVERED', label: 'Delivered', orderStatus: 'DELIVERED' },
];

export const VALID_PRE_ORDER_STAGE_KEYS = new Set(
  PRE_ORDER_FULFILLMENT_STAGES.map((s) => s.key)
);

const parseOptionalDate = (value, fallback = null) => {
  if (value === undefined) return fallback;
  if (value === null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    const err = new Error('Invalid date provided for Pre-Order field.');
    err.statusCode = 400;
    throw err;
  }
  return d;
};

const parseOptionalInt = (value, fallback = null) => {
  if (value === undefined) return fallback;
  if (value === null || value === '') return null;
  const parsed = parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed < 0) {
    const err = new Error('Pre-Order quantity limit must be a non-negative integer.');
    err.statusCode = 400;
    throw err;
  }
  return parsed === 0 ? null : parsed;
};

/**
 * Parse & validate Pre-Order fields on product create/update.
 * Existing products default to Regular Product (isPreOrder: false).
 */
export const parsePreOrderFields = (data = {}, existing = null) => {
  const isPreOrder =
    data.isPreOrder !== undefined
      ? Boolean(data.isPreOrder)
      : Boolean(existing?.isPreOrder);

  if (!isPreOrder) {
    return {
      isPreOrder: false,
      preOrderEnabled: false,
      preOrderExpectedArrival: null,
      preOrderEstimatedDelivery: null,
      preOrderQuantityLimit: null,
      preOrderDescription: null,
      preOrderStartDate: null,
      preOrderEndDate: null,
    };
  }

  const preOrderEnabled =
    data.preOrderEnabled !== undefined
      ? Boolean(data.preOrderEnabled)
      : existing
      ? Boolean(existing.preOrderEnabled)
      : true;

  const preOrderStartDate = parseOptionalDate(
    data.preOrderStartDate,
    existing?.preOrderStartDate ?? null
  );
  const preOrderEndDate = parseOptionalDate(
    data.preOrderEndDate,
    existing?.preOrderEndDate ?? null
  );

  if (preOrderStartDate && preOrderEndDate && preOrderEndDate < preOrderStartDate) {
    const err = new Error('Pre-Order end date cannot be earlier than start date.');
    err.statusCode = 400;
    throw err;
  }

  return {
    isPreOrder: true,
    preOrderEnabled,
    preOrderExpectedArrival: parseOptionalDate(
      data.preOrderExpectedArrival,
      existing?.preOrderExpectedArrival ?? null
    ),
    preOrderEstimatedDelivery:
      data.preOrderEstimatedDelivery !== undefined
        ? String(data.preOrderEstimatedDelivery || '').trim() || null
        : existing?.preOrderEstimatedDelivery ?? null,
    preOrderQuantityLimit: parseOptionalInt(
      data.preOrderQuantityLimit,
      existing?.preOrderQuantityLimit ?? null
    ),
    preOrderDescription:
      data.preOrderDescription !== undefined
        ? String(data.preOrderDescription || '').trim() || null
        : existing?.preOrderDescription ?? null,
    preOrderStartDate,
    preOrderEndDate,
  };
};

/**
 * Evaluate whether a Pre-Order product is currently open for advance orders.
 */
export const evaluatePreOrderAvailability = (product, requestedQty = 0) => {
  if (!product || !product.isPreOrder) {
    return { isPreOrder: false, isOpen: false, reason: 'NOT_PREORDER', remaining: null };
  }

  const sold = Number(product.preOrderSoldCount || 0);
  const limit =
    product.preOrderQuantityLimit !== null && product.preOrderQuantityLimit !== undefined
      ? Number(product.preOrderQuantityLimit)
      : null;
  const remaining = limit !== null ? Math.max(0, limit - sold) : null;

  if (!product.preOrderEnabled) {
    return {
      isPreOrder: true,
      isOpen: false,
      reason: 'DISABLED',
      message: `Pre-orders for "${product.name}" are currently closed.`,
      remaining,
    };
  }

  const now = new Date();
  if (product.preOrderStartDate && new Date(product.preOrderStartDate) > now) {
    return {
      isPreOrder: true,
      isOpen: false,
      reason: 'NOT_STARTED',
      message: `Pre-orders for "${product.name}" have not started yet.`,
      remaining,
    };
  }
  if (product.preOrderEndDate && new Date(product.preOrderEndDate) < now) {
    return {
      isPreOrder: true,
      isOpen: false,
      reason: 'ENDED',
      message: `The pre-order window for "${product.name}" has ended.`,
      remaining,
    };
  }
  if (limit !== null && sold + Number(requestedQty || 0) > limit) {
    return {
      isPreOrder: true,
      isOpen: remaining > 0,
      reason: 'LIMIT_REACHED',
      message:
        remaining > 0
          ? `Only ${remaining} pre-order unit(s) remaining for "${product.name}".`
          : `Pre-order limit reached for "${product.name}".`,
      remaining,
    };
  }

  return {
    isPreOrder: true,
    isOpen: true,
    reason: 'OPEN',
    remaining,
  };
};

export const serializePreOrderFields = (product) => {
  if (!product) return {};
  const isPreOrder = Boolean(product.isPreOrder);
  const sold = Number(product.preOrderSoldCount || 0);
  const limit =
    product.preOrderQuantityLimit !== null && product.preOrderQuantityLimit !== undefined
      ? Number(product.preOrderQuantityLimit)
      : null;
  const avail = evaluatePreOrderAvailability(product, 0);

  return {
    isPreOrder,
    preOrderEnabled: Boolean(product.preOrderEnabled),
    preOrderOpen: isPreOrder && avail.isOpen,
    preOrderExpectedArrival: product.preOrderExpectedArrival || null,
    preOrderEstimatedDelivery: product.preOrderEstimatedDelivery || null,
    preOrderQuantityLimit: limit,
    preOrderSoldCount: sold,
    preOrderRemaining: limit !== null ? Math.max(0, limit - sold) : null,
    preOrderDescription: product.preOrderDescription || null,
    preOrderStartDate: product.preOrderStartDate || null,
    preOrderEndDate: product.preOrderEndDate || null,
  };
};
