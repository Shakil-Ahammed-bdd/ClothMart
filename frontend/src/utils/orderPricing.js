// frontend/src/utils/orderPricing.js
// Single source of truth for ClothMart delivery charges (Inside Dhaka: ৳70, Outside Dhaka: ৳120)
// and safe price breakdown extraction for both new and historical orders.

export const DELIVERY_CHARGE_INSIDE_DHAKA = 70;
export const DELIVERY_CHARGE_OUTSIDE_DHAKA = 120;

export function calculateDeliveryCharge({ division = '', district = '', city = '' } = {}) {
  const div = String(division || '').trim().toLowerCase();
  const dist = String(district || '').trim().toLowerCase();
  const c = String(city || '').trim().toLowerCase();

  const isInsideDhaka =
    (div === 'dhaka' && dist === 'dhaka') ||
    (!div && dist === 'dhaka') ||
    (!div && !dist && c.includes('dhaka'));

  return {
    isInsideDhaka,
    deliveryZone: isInsideDhaka ? 'INSIDE_DHAKA' : 'OUTSIDE_DHAKA',
    deliveryZoneLabel: isInsideDhaka ? 'Inside Dhaka' : 'Outside Dhaka',
    deliveryCharge: isInsideDhaka ? DELIVERY_CHARGE_INSIDE_DHAKA : DELIVERY_CHARGE_OUTSIDE_DHAKA,
  };
}

/**
 * Extracts accurate price breakdown from a saved order WITHOUT recalculating historical orders.
 */
export function getOrderPriceBreakdown(order) {
  if (!order) {
    return {
      subtotal: 0,
      discount: 0,
      couponCode: null,
      deliveryCharge: null,
      deliveryZoneLabel: null,
      totalAmount: 0,
    };
  }

  const addr = order.shippingAddress && typeof order.shippingAddress === 'object'
    ? order.shippingAddress
    : {};
  const items = Array.isArray(order.items) ? order.items : [];
  const itemsSum = items.reduce((sum, i) => {
    const line = i.subtotal !== undefined
      ? Number(i.subtotal)
      : Number(i.unitPrice ?? i.price ?? 0) * Number(i.quantity || 1);
    return sum + line;
  }, 0);

  const subtotal = addr.itemsSubtotal !== undefined ? Number(addr.itemsSubtotal) : itemsSum;
  const discount = Number(order.discountAmount ?? addr.discountAmount ?? 0);
  const couponCode = addr.couponCode || null;
  const totalAmount = Number(order.totalAmount ?? 0);

  // Use stored delivery charge for new orders; for historical orders, infer ONLY if unambiguous (no mutation)
  let deliveryCharge = null;
  if (order.deliveryCharge !== undefined && order.deliveryCharge !== null) {
    deliveryCharge = Number(order.deliveryCharge);
  } else if (addr.deliveryCharge !== undefined && addr.deliveryCharge !== null) {
    deliveryCharge = Number(addr.deliveryCharge);
  } else if (items.length > 0) {
    const inferred = Number((totalAmount - (subtotal - discount)).toFixed(2));
    if (inferred >= 0) deliveryCharge = inferred;
  }

  const deliveryZoneLabel =
    addr.deliveryZoneLabel ||
    (addr.deliveryZone === 'INSIDE_DHAKA'
      ? 'Inside Dhaka'
      : addr.deliveryZone === 'OUTSIDE_DHAKA'
      ? 'Outside Dhaka'
      : null);

  return {
    subtotal,
    discount,
    couponCode,
    deliveryCharge,
    deliveryZoneLabel,
    totalAmount,
  };
}
