// frontend/src/utils/orderWorkflow.js
// Single source of truth for ClothMart's unified 3-Step Order Progression + separate Cancelled status.

export const ORDER_STEPS = [
  {
    key: 'STEP_1',
    stepLabel: 'Step 1',
    title: 'We call to confirm',
    description: 'We check the order and your address with you.',
  },
  {
    key: 'STEP_2',
    stepLabel: 'Step 2',
    title: 'We pack and ship',
    description: 'Once confirmed, it goes to the courier.',
  },
  {
    key: 'STEP_3',
    stepLabel: 'Step 3',
    title: 'Delivered, you pay',
    description: '1-2 days inside Dhaka city. Cash on delivery.',
  },
];

/**
 * Maps backend OrderStatus enum values to the 3-step customer progression index:
 *  - 0: Step 1 (PENDING)
 *  - 1: Step 2 (CONFIRMED, PROCESSING, SHIPPED)
 *  - 2: Step 3 (DELIVERED)
 *  - -1: Terminal Cancelled (CANCELLED)
 */
export function getOrderStepIndex(status) {
  switch (String(status || '').toUpperCase()) {
    case 'PENDING':
    case 'PENDING_CONFIRMATION':
      return 0;
    case 'CONFIRMED':
    case 'PROCESSING':
    case 'SHIPPED':
      return 1;
    case 'DELIVERED':
      return 2;
    case 'CANCELLED':
      return -1;
    default:
      return 0;
  }
}

/**
 * Consistent color/label metadata used across Admin Dashboard & Customer pages.
 */
export function getOrderStageMeta(status) {
  const s = String(status || '').toUpperCase();
  if (s === 'PENDING' || s === 'PENDING_CONFIRMATION') {
    return {
      key: 'PENDING',
      label: 'Pending Confirmation',
      shortLabel: 'Pending',
      badgeVariant: 'warning',
      className: 'bg-amber-50 text-amber-800 border border-amber-200',
    };
  }
  if (s === 'CONFIRMED' || s === 'PROCESSING' || s === 'SHIPPED') {
    return {
      key: 'STEP_2',
      label: s === 'SHIPPED' ? 'Shipped' : 'Confirmed & Packing',
      shortLabel: s === 'SHIPPED' ? 'Shipped' : 'Confirmed',
      badgeVariant: 'info',
      className: 'bg-blue-50 text-blue-800 border border-blue-200',
    };
  }
  if (s === 'DELIVERED') {
    return {
      key: 'DELIVERED',
      label: 'Delivered',
      shortLabel: 'Delivered',
      badgeVariant: 'success',
      className: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    };
  }
  if (s === 'CANCELLED') {
    return {
      key: 'CANCELLED',
      label: 'Order Cancelled',
      shortLabel: 'Cancelled',
      badgeVariant: 'danger',
      className: 'bg-red-50 text-red-700 border border-red-200',
    };
  }
  return {
    key: s,
    label: s,
    shortLabel: s,
    badgeVariant: 'secondary',
    className: 'bg-gray-100 text-gray-700 border border-gray-200',
  };
}

/**
 * Extracts cancellation reason, timestamp, and admin identity from statusHistory.
 */
export function getCancellationMeta(order) {
  if (!order || String(order.status || '').toUpperCase() !== 'CANCELLED') return null;
  const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
  const cancelEntry = [...history].reverse().find((h) => String(h.status || '').toUpperCase() === 'CANCELLED');
  return {
    reason: cancelEntry?.notes || 'Cancelled by administrator.',
    cancelledAt: cancelEntry?.createdAt || order.updatedAt || order.createdAt,
    cancelledBy: cancelEntry?.changedBy?.name || cancelEntry?.changedBy?.email || null,
  };
}
