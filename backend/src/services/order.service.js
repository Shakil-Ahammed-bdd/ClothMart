// backend/src/services/order.service.js
// Business logic for Checkout, Orders, Lifecycle Status Transitions, and Stock Management.

import prisma from '../config/prismaClient.js';
import { createNotification, notifyAdmins } from './notification.service.js';
import { logAdminAction } from './adminOperations.service.js';
import { getActiveReservedByVariantIds, releaseExpiredReservations } from './reservation.service.js';
import { notifyOrderEvent, notifyDeliveryEvent } from './email/emailNotification.service.js';
import { evaluatePreOrderAvailability } from '../utils/preOrder.js';

// In-memory fallback stores for testing & when DB is offline
const fallbackOrders = [];
const fallbackOrderItems = [];
const fallbackStatusHistories = [];
let nextOrderId = 2001;

// Fixed authoritative delivery charges (never trust frontend-submitted delivery fees)
export const DELIVERY_CHARGE_INSIDE_DHAKA = 70;
export const DELIVERY_CHARGE_OUTSIDE_DHAKA = 120;

export const resolveDeliveryCharge = (shippingAddress = {}) => {
  const division = String(shippingAddress?.division || '').trim().toLowerCase();
  const district = String(shippingAddress?.district || '').trim().toLowerCase();
  const city = String(shippingAddress?.city || '').trim().toLowerCase();

  const isInsideDhaka =
    (division === 'dhaka' && district === 'dhaka') ||
    (!division && district === 'dhaka') ||
    (!division && !district && city.includes('dhaka'));

  return {
    deliveryZone: isInsideDhaka ? 'INSIDE_DHAKA' : 'OUTSIDE_DHAKA',
    deliveryZoneLabel: isInsideDhaka ? 'Inside Dhaka' : 'Outside Dhaka',
    deliveryCharge: isInsideDhaka ? DELIVERY_CHARGE_INSIDE_DHAKA : DELIVERY_CHARGE_OUTSIDE_DHAKA,
  };
};

// Valid 3-Step lifecycle status transitions (legacy PROCESSING seamlessly maps into Step 2)
export const VALID_TRANSITIONS = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['SHIPPED', 'DELIVERED', 'PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'DELIVERED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [], // Terminal state – COD payment status remains managed separately
  CANCELLED: [], // Terminal state – cancelled orders cannot be revived
};

// Valid delivery tracking transitions
export const VALID_DELIVERY_TRANSITIONS = {
  PENDING: ['CONFIRMED', 'PROCESSING', 'READY_FOR_DISPATCH', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'READY_FOR_DISPATCH', 'SHIPPED', 'CANCELLED'],
  PROCESSING: ['READY_FOR_DISPATCH', 'SHIPPED', 'CANCELLED'],
  READY_FOR_DISPATCH: ['SHIPPED', 'OUT_FOR_DELIVERY', 'CANCELLED'],
  SHIPPED: ['OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED', 'RETURNED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'DELIVERY_FAILED', 'RETURNED'],
  DELIVERY_FAILED: ['READY_FOR_DISPATCH', 'OUT_FOR_DELIVERY', 'RETURNED', 'CANCELLED'],
  RETURNED: [],
  DELIVERED: [],
  CANCELLED: [],
};

/**
 * ── 1. Create Order (Checkout) ─────────────────────────────────────────
 * Validates stock, calculates prices server-side, deducts inventory atomically,
 * and creates order + order items + initial status history.
 */
export const validateCouponForOrder = async ({
  code,
  orderType = 'RETAIL',
  subtotal = 0,
  db = prisma,
}) => {
  const normalizedCode = String(code || '').trim().toUpperCase();
  if (!normalizedCode) {
    const err = new Error('Coupon code is required.');
    err.statusCode = 400;
    throw err;
  }

  const coupon = await db.coupon.findUnique({
    where: { code: normalizedCode },
  });

  if (!coupon || !coupon.isActive) {
    const err = new Error('Invalid or inactive coupon code.');
    err.statusCode = 400;
    throw err;
  }

  const now = new Date();
  if (coupon.startsAt && new Date(coupon.startsAt) > now) {
    const err = new Error('This coupon is not active yet.');
    err.statusCode = 400;
    throw err;
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < now) {
    const err = new Error('This coupon has expired.');
    err.statusCode = 400;
    throw err;
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    const err = new Error('This coupon has reached its usage limit.');
    err.statusCode = 400;
    throw err;
  }
  if (coupon.appliesTo !== 'ALL' && coupon.appliesTo !== orderType) {
    const err = new Error(`This coupon is only valid for ${coupon.appliesTo.toLowerCase()} orders.`);
    err.statusCode = 400;
    throw err;
  }

  const numericSubtotal = Number(subtotal) || 0;
  const minOrderAmount = Number(coupon.minOrderAmount || 0);
  if (numericSubtotal < minOrderAmount) {
    const err = new Error(
      `Minimum order amount of ৳${minOrderAmount.toLocaleString()} is required for this coupon.`
    );
    err.statusCode = 400;
    throw err;
  }

  const rawDiscount =
    coupon.discountType === 'PERCENT'
      ? (numericSubtotal * Number(coupon.discountValue)) / 100
      : Number(coupon.discountValue);
  const discountAmount = Math.min(numericSubtotal, Math.max(0, Number(rawDiscount.toFixed(2))));
  const finalTotal = Math.max(0, Number((numericSubtotal - discountAmount).toFixed(2)));

  return {
    coupon,
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: Number(coupon.discountValue),
    discountAmount,
    finalTotal,
  };
};

export const createOrder = async ({
  userId,
  userRole,
  wholesaleStatus = null,
  orderType = 'RETAIL',
  items = [],
  shippingAddress,
  paymentMethod = 'CASH_ON_DELIVERY',
  notes = null,
  couponCode = null,
  requireReservation = false,
}) => {
  // 1. Validate Order Type & User Privileges
  if (orderType === 'WHOLESALE') {
    if (userRole !== 'WHOLESALE_CUSTOMER' && userRole !== 'ADMIN') {
      const err = new Error('Only approved wholesale merchants can place wholesale bulk orders');
      err.statusCode = 403;
      throw err;
    }
    if (userRole === 'WHOLESALE_CUSTOMER' && wholesaleStatus && wholesaleStatus !== 'APPROVED') {
      const err = new Error('Your wholesale access is not active.');
      err.statusCode = 403;
      throw err;
    }
  } else {
    if (userRole === 'WHOLESALE_CUSTOMER') {
      const err = new Error('Wholesale accounts must place orders through the Wholesale Storefront.');
      err.statusCode = 403;
      throw err;
    }
    if (userRole === 'CUSTOMER' && wholesaleStatus === 'PENDING') {
      const err = new Error('Pending wholesale applicants cannot place retail orders while application is under review.');
      err.statusCode = 403;
      throw err;
    }
  }

  // 2. Validate Items Array
  if (!Array.isArray(items) || items.length === 0) {
    const err = new Error('Your cart is empty. Please add items to checkout.');
    err.statusCode = 400;
    throw err;
  }

  // 3. Validate Shipping Address
  if (!shippingAddress || !shippingAddress.fullName || !shippingAddress.phone || !shippingAddress.street) {
    const err = new Error('Full shipping address (Recipient name, phone, street) is required');
    err.statusCode = 400;
    throw err;
  }

  try {
    // 4. Aggregate duplicate variantIds & fetch all requested variants from Database
    const qtyByVariant = new Map();
    for (const item of items) {
      const vId = parseInt(item.variantId, 10);
      const q = parseInt(item.quantity, 10);
      if (Number.isNaN(vId) || Number.isNaN(q) || q <= 0) {
        const err = new Error('Invalid variant or quantity in order items.');
        err.statusCode = 400;
        throw err;
      }
      qtyByVariant.set(vId, (qtyByVariant.get(vId) || 0) + q);
    }

    const variantIds = Array.from(qtyByVariant.keys());
    const variants = await prisma.productVariant.findMany({
      where: { id: { in: variantIds } },
      include: {
        product: true,
      },
    });

    if (variants.length !== variantIds.length) {
      const err = new Error('One or more selected product variants could not be found');
      err.statusCode = 404;
      throw err;
    }

    // 5. Pre-validate stock and MOQ, and calculate server-verified prices
    let totalAmount = 0;
    const preparedItems = [];

    for (const [vId, requestedQty] of qtyByVariant.entries()) {
      const variant = variants.find((v) => v.id === vId);
      const product = variant.product;

      // Check storefront visibility strictly on backend
      if (orderType === 'WHOLESALE' && product.showOnWholesale === false) {
        const err = new Error(`Item "${product.name}" is not available for wholesale orders.`);
        err.statusCode = 403;
        throw err;
      }
      if (orderType === 'RETAIL' && product.showOnRetail === false) {
        const err = new Error(`Item "${product.name}" is not available for retail orders.`);
        err.statusCode = 403;
        throw err;
      }

      // Check MOQ for Wholesale orders
      if (orderType === 'WHOLESALE') {
        const moq = product.moq || 1;
        if (requestedQty < moq) {
          const err = new Error(`Item "${product.name}" requires minimum order quantity (MOQ) of ${moq} units.`);
          err.statusCode = 400;
          throw err;
        }
      }

      // Pre-Order vs Regular stock validation
      const itemIsPreOrder = Boolean(product.isPreOrder);
      if (itemIsPreOrder) {
        const poAvail = evaluatePreOrderAvailability(product, requestedQty);
        if (!poAvail.isOpen || poAvail.reason === 'LIMIT_REACHED') {
          const err = new Error(poAvail.message || `Pre-orders are not available for "${product.name}".`);
          err.statusCode = 400;
          throw err;
        }
      } else {
        // Regular product: strict physical stock availability check
        if (variant.stock < requestedQty) {
          const err = new Error(
            `Insufficient stock for "${product.name}" (${variant.size} / ${variant.color}). Available: ${variant.stock}, Requested: ${requestedQty}.`
          );
          err.statusCode = 400;
          throw err;
        }
      }

      // Unit price determined strictly from server database
      const unitPrice = orderType === 'WHOLESALE' ? Number(product.wholesalePrice) : Number(product.retailPrice);
      const subtotal = unitPrice * requestedQty;
      totalAmount += subtotal;

      preparedItems.push({
        variant,
        product,
        quantity: requestedQty,
        unitPrice,
        subtotal,
        isPreOrder: itemIsPreOrder,
        preOrderExpectedArrival: itemIsPreOrder ? (product.preOrderExpectedArrival || null) : null,
      });
    }

    const regularPreparedItems = preparedItems.filter((p) => !p.isPreOrder);
    const preOrderPreparedItems = preparedItems.filter((p) => p.isPreOrder);
    const regularVariantIds = regularPreparedItems.map((p) => p.variant.id);
    const orderIsPreOrder = preOrderPreparedItems.length > 0;
    const earliestPreOrderArrival = preOrderPreparedItems
      .map((p) => p.preOrderExpectedArrival)
      .filter(Boolean)
      .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0] || null;

    // 6. Execute atomic database transaction:
    //    - Regular items: lock rows + deduct physical variant stock atomically
    //    - Pre-Order items: enforce enabled/window/limit + atomically increment preOrderSoldCount (NO physical stock deduction)
    //    - Create Order + OrderItems + initial OrderStatusHistory
    const result = await prisma.$transaction(async (tx) => {
      if (regularVariantIds.length > 0) {
        await releaseExpiredReservations(tx);

        // Lock regular variant rows to prevent concurrent reservation/checkout overselling
        await tx.$queryRaw`
          SELECT id FROM product_variants
          WHERE id = ANY(${regularVariantIds}::int[])
          FOR UPDATE
        `;

        const otherReservedMap = await getActiveReservedByVariantIds(regularVariantIds, {
          excludeUserId: userId,
          tx,
        });

        if (requireReservation && tx.stockReservation) {
          const ownActive = await tx.stockReservation.findMany({
            where: {
              userId,
              variantId: { in: regularVariantIds },
              status: 'ACTIVE',
              expiresAt: { gt: new Date() },
            },
          });
          const ownQtyMap = new Map();
          for (const r of ownActive) {
            ownQtyMap.set(r.variantId, (ownQtyMap.get(r.variantId) || 0) + r.quantity);
          }
          for (const prep of regularPreparedItems) {
            if ((ownQtyMap.get(prep.variant.id) || 0) < prep.quantity) {
              const err = new Error(
                `Your reservation for "${prep.product.name}" (${prep.variant.size}/${prep.variant.color}) has expired or is incomplete. Please revalidate your cart.`
              );
              err.statusCode = 400;
              throw err;
            }
          }
        }

        // a. Fetch fresh locked stock in ONE batched query (replaces N serial findUnique calls)
        const freshVariants = await tx.productVariant.findMany({
          where: { id: { in: regularVariantIds } },
          select: { id: true, stock: true },
        });
        const freshStockById = new Map(freshVariants.map((v) => [v.id, v.stock]));

        // Verify available stock for every regular item before deducting
        for (const prep of regularPreparedItems) {
          const otherReserved = otherReservedMap.get(prep.variant.id) || 0;
          const freshStock = freshStockById.get(prep.variant.id) || 0;
          const availableForUser = freshStock - otherReserved;

          if (availableForUser < prep.quantity) {
            const err = new Error(
              `Insufficient available stock for "${prep.product.name}" (${prep.variant.size} / ${prep.variant.color}). Available: ${Math.max(0, availableForUser)}, Requested: ${prep.quantity}.`
            );
            err.statusCode = 400;
            throw err;
          }
        }

        // Atomic conditional stock deduction (parallelized inside transaction — rows already locked FOR UPDATE)
        const deductResults = await Promise.all(
          regularPreparedItems.map((prep) =>
            tx.productVariant.updateMany({
              where: {
                id: prep.variant.id,
                stock: { gte: prep.quantity },
              },
              data: {
                stock: { decrement: prep.quantity },
              },
            })
          )
        );
        const failedIdx = deductResults.findIndex((r) => r.count === 0);
        if (failedIdx !== -1) {
          const prep = regularPreparedItems[failedIdx];
          const err = new Error(
            `Insufficient stock for "${prep.product.name}" (${prep.variant.size} / ${prep.variant.color}). Concurrent checkout prevented overselling.`
          );
          err.statusCode = 400;
          throw err;
        }
      }

      // a2. Pre-Order items: aggregate per product and atomically reserve Pre-Order commitment count
      if (preOrderPreparedItems.length > 0) {
        const preOrderQtyByProduct = new Map();
        for (const prep of preOrderPreparedItems) {
          const prev = preOrderQtyByProduct.get(prep.product.id) || { product: prep.product, qty: 0 };
          prev.qty += prep.quantity;
          preOrderQtyByProduct.set(prep.product.id, prev);
        }

        for (const [productId, { qty }] of preOrderQtyByProduct.entries()) {
          const freshProd = await tx.product.findUnique({ where: { id: productId } });
          const poCheck = evaluatePreOrderAvailability(freshProd, qty);
          if (!freshProd || !poCheck.isOpen || poCheck.reason === 'LIMIT_REACHED') {
            const err = new Error(
              poCheck.message || `Pre-orders are no longer available for "${freshProd?.name || 'this product'}".`
            );
            err.statusCode = 400;
            throw err;
          }

          const limit =
            freshProd.preOrderQuantityLimit !== null && freshProd.preOrderQuantityLimit !== undefined
              ? Number(freshProd.preOrderQuantityLimit)
              : null;

          const updated = await tx.product.updateMany({
            where: {
              id: productId,
              isPreOrder: true,
              preOrderEnabled: true,
              ...(limit !== null ? { preOrderSoldCount: { lte: limit - qty } } : {}),
            },
            data: {
              preOrderSoldCount: { increment: qty },
            },
          });

          if (updated.count === 0) {
            const err = new Error(
              `Pre-order limit reached or closed for "${freshProd.name}". Please review your quantity.`
            );
            err.statusCode = 400;
            throw err;
          }
        }
      }

      // b & b2. Convert active reservations + remove ordered DB cart items concurrently in the same transaction
      const cleanupOps = [];
      if (tx.stockReservation) {
        cleanupOps.push(
          tx.stockReservation.updateMany({
            where: {
              userId,
              variantId: { in: variantIds },
              status: 'ACTIVE',
            },
            data: { status: 'CONVERTED' },
          })
        );
      }
      if (tx.cartItem && userId) {
        cleanupOps.push(
          tx.cartItem.deleteMany({
            where: {
              cart: { userId },
              variantId: { in: variantIds },
            },
          })
        );
      }
      if (cleanupOps.length > 0) {
        await Promise.all(cleanupOps);
      }

      // b. Validate & apply coupon atomically if provided
      let discountedSubtotal = totalAmount;
      let couponDiscount = 0;
      let appliedCouponCode = null;
      if (couponCode && String(couponCode).trim()) {
        const couponCheck = await validateCouponForOrder({
          code: couponCode,
          orderType,
          subtotal: totalAmount,
          db: tx,
        });
        const updatedCoupon = await tx.coupon.updateMany({
          where: {
            id: couponCheck.coupon.id,
            isActive: true,
            ...(couponCheck.coupon.usageLimit !== null
              ? { usedCount: { lt: couponCheck.coupon.usageLimit } }
              : {}),
          },
          data: { usedCount: { increment: 1 } },
        });
        if (updatedCoupon.count === 0) {
          const err = new Error('This coupon is no longer available or has reached its usage limit.');
          err.statusCode = 400;
          throw err;
        }
        couponDiscount = couponCheck.discountAmount;
        discountedSubtotal = couponCheck.finalTotal;
        appliedCouponCode = couponCheck.code;
      }

      // c. Authoritative server-side Delivery Charge (Inside Dhaka: ৳70, Outside Dhaka: ৳120)
      const { deliveryZone, deliveryZoneLabel, deliveryCharge } = resolveDeliveryCharge(shippingAddress);
      const finalOrderTotal = Math.max(0, Number((discountedSubtotal + deliveryCharge).toFixed(2)));

      const shippingSnapshot = {
        ...shippingAddress,
        deliveryZone,
        deliveryZoneLabel,
        deliveryCharge,
        itemsSubtotal: Number(totalAmount.toFixed(2)),
        discountAmount: Number(couponDiscount.toFixed(2)),
        ...(appliedCouponCode ? { couponCode: appliedCouponCode } : {}),
      };

      const combinedNotes = appliedCouponCode
        ? `${notes ? `${notes} ` : ''}[Coupon: ${appliedCouponCode}, Discount: -৳${couponDiscount.toLocaleString()}]`
        : notes;

      // d. Create Order
      const newOrder = await tx.order.create({
        data: {
          userId,
          orderType,
          status: 'PENDING',
          deliveryStatus: 'PENDING',
          isPreOrder: orderIsPreOrder,
          preOrderFulfillmentStage: orderIsPreOrder ? 'PRE_ORDER_RECEIVED' : null,
          preOrderExpectedArrival: earliestPreOrderArrival,
          totalAmount: finalOrderTotal,
          shippingAddress: shippingSnapshot,
          paymentMethod,
          notes: combinedNotes,
          items: {
            create: preparedItems.map((p) => ({
              productId: p.product.id,
              variantId: p.variant.id,
              productName: p.product.name,
              variantSize: p.variant.size,
              variantColor: p.variant.color,
              quantity: p.quantity,
              unitPrice: p.unitPrice,
              subtotal: p.subtotal,
              isPreOrder: p.isPreOrder,
              preOrderExpectedArrival: p.preOrderExpectedArrival,
            })),
          },
          statusHistory: {
            create: {
              status: 'PENDING',
              deliveryStatus: 'PENDING',
              notes: orderIsPreOrder
                ? 'Pre-Order placed by customer via Cash on Delivery'
                : 'Order placed by customer via Cash on Delivery',
            },
          },
        },
        include: {
          items: true,
          statusHistory: true,
        },
      });

      return newOrder;
    });

    // 7. Dispatch non-blocking notifications & emails AFTER transaction commits so order confirmation returns immediately
    const lowStockItems = regularPreparedItems.filter((p) => p.variant.stock - p.quantity <= 10);
    const postCommitTasks = [
      createNotification(userId, {
        title: `Order #${result.id} Placed Successfully!`,
        message: `Your ${orderType.toLowerCase()} order of ৳${Number(result.totalAmount).toLocaleString()} has been received and is pending fulfillment.`,
        type: 'SUCCESS',
        link: `/orders/${result.id}`,
      }),
      notifyOrderEvent('orderConfirmation', result.id),
      notifyAdmins({
        title: `New ${orderType === 'WHOLESALE' ? 'Wholesale' : 'Retail'} Order #${result.id}`,
        message: `Order #${result.id} (${orderType}) totaling ৳${totalAmount.toLocaleString()} was placed and awaits confirmation.`,
        type: 'INFO',
        link: '/admin/orders',
      }),
    ];

    if (lowStockItems.length > 0) {
      const summary = lowStockItems
        .map((p) => `${p.product.name} (${p.variant.size}/${p.variant.color}: ${p.variant.stock - p.quantity} left)`)
        .slice(0, 3)
        .join(', ');
      postCommitTasks.push(
        notifyAdmins({
          title: `Low-Stock Alert (${lowStockItems.length} variant${lowStockItems.length > 1 ? 's' : ''})`,
          message: `Inventory dropped to low stock after Order #${result.id}: ${summary}.`,
          type: 'WARNING',
          link: '/admin/inventory',
        })
      );
    }

    // Fire-and-forget post-commit side effects (errors must never fail an already-committed order)
    Promise.allSettled(postCommitTasks).catch(() => {});

    return result;
  } catch (err) {
    if (err.statusCode) throw err;

    // Fallback transactional simulation when DB is offline
    let totalAmount = 0;
    const preparedItems = [];

    for (const item of items) {
      const requestedQty = parseInt(item.quantity, 10) || 1;
      const unitPrice = orderType === 'WHOLESALE' ? 950 : 1650;
      const subtotal = unitPrice * requestedQty;
      totalAmount += subtotal;

      preparedItems.push({
        productId: item.productId || 1,
        variantId: item.variantId || 101,
        productName: item.name || 'Casual Cotton Shirt',
        variantSize: item.size || 'M',
        variantColor: item.color || 'White',
        quantity: requestedQty,
        unitPrice,
        subtotal,
      });
    }

    const orderId = nextOrderId++;
    const mockOrder = {
      id: orderId,
      userId,
      orderType,
      status: 'PENDING',
      totalAmount,
      shippingAddress,
      paymentMethod,
      notes,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      items: preparedItems.map((p, idx) => ({ id: idx + 1, orderId, ...p })),
      statusHistory: [
        {
          id: 1,
          orderId,
          status: 'PENDING',
          notes: 'Order placed by customer via Cash on Delivery',
          createdAt: new Date().toISOString(),
        },
      ],
    };

    fallbackOrders.unshift(mockOrder);

    await createNotification(userId, {
      title: `Order #${orderId} Placed Successfully!`,
      message: `Your ${orderType.toLowerCase()} order of ৳${totalAmount.toLocaleString()} has been received and is pending fulfillment.`,
      type: 'SUCCESS',
      link: `/orders/${orderId}`,
    });

    return mockOrder;
  }
};

/**
 * ── 2. Get Customer's Own Orders ───────────────────────────────────────
 */
export const getMyOrders = async (userId, { orderType, page = 1, limit = 10 } = {}) => {
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  try {
    const where = { userId };
    if (orderType && orderType !== 'ALL') where.orderType = orderType;

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          items: true,
          statusHistory: { orderBy: { createdAt: 'asc' } },
        },
      }),
      prisma.order.count({ where }),
    ]);

    return {
      orders: orders.map((o) => ({
        ...o,
        totalAmount: Number(o.totalAmount),
        items: o.items.map((i) => ({
          ...i,
          unitPrice: Number(i.unitPrice),
          subtotal: Number(i.subtotal),
        })),
      })),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  } catch (err) {
    let list = fallbackOrders.filter((o) => o.userId === userId);
    if (orderType && orderType !== 'ALL') list = list.filter((o) => o.orderType === orderType);

    return {
      orders: list.slice(skip, skip + limitNum),
      pagination: {
        total: list.length,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(list.length / limitNum) || 1,
      },
    };
  }
};

/**
 * ── 3. Get Single Order Details (Security Scoped) ──────────────────────
 */
export const getOrderById = async (orderId, requestingUser) => {
  const id = parseInt(orderId, 10);
  if (isNaN(id)) {
    const err = new Error('Invalid order ID');
    err.statusCode = 400;
    throw err;
  }

  try {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        items: {
          include: {
            product: {
              select: {
                id: true,
                slug: true,
                images: { where: { isPrimary: true }, take: 1 },
              },
            },
          },
        },
        statusHistory: {
          include: {
            changedBy: { select: { id: true, name: true, email: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
        shipments: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            provider: true,
            environment: true,
            consignmentId: true,
            trackingCode: true,
            trackingUrl: true,
            merchantOrderId: true,
            status: true,
            providerStatus: true,
            codAmount: true,
            deliveryFee: true,
            parcelWeight: true,
            itemDescription: true,
            quantity: true,
            errorMessage: true,
            isActive: true,
            bookedAt: true,
            lastSyncedAt: true,
            createdAt: true,
            statusHistory: {
              orderBy: { createdAt: 'desc' },
              select: {
                id: true,
                status: true,
                providerStatus: true,
                message: true,
                source: true,
                createdAt: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      const err = new Error('Order not found');
      err.statusCode = 404;
      throw err;
    }

    // Security check: non-admin can only access their own order
    if (requestingUser.role !== 'ADMIN' && order.userId !== requestingUser.id) {
      const err = new Error('Access denied: You can only view your own orders');
      err.statusCode = 403;
      throw err;
    }

    return {
      ...order,
      totalAmount: Number(order.totalAmount),
      items: order.items.map((i) => ({
        ...i,
        unitPrice: Number(i.unitPrice),
        subtotal: Number(i.subtotal),
        imageUrl: i.product?.images?.[0]?.url || '',
      })),
    };
  } catch (err) {
    if (err.statusCode) throw err;

    const ord = fallbackOrders.find((o) => o.id === id);
    if (!ord) {
      const err404 = new Error('Order not found');
      err404.statusCode = 404;
      throw err404;
    }

    if (requestingUser.role !== 'ADMIN' && ord.userId !== requestingUser.id) {
      const err403 = new Error('Access denied: You can only view your own orders');
      err403.statusCode = 403;
      throw err403;
    }

    return ord;
  }
};

/**
 * ── 4. Update Order Status with Lifecycle Validation & Cancellation Restoration ──
 */
export const updateOrderStatusWorkflow = async (orderId, newStatus, adminUser, notes = '') => {
  const id = parseInt(orderId, 10);
  if (isNaN(id)) {
    const err = new Error('Invalid order ID');
    err.statusCode = 400;
    throw err;
  }

  try {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
      },
    });

    if (!order) {
      const err = new Error('Order not found');
      err.statusCode = 404;
      throw err;
    }

    const currentStatus = order.status;

    // Validate lifecycle transition
    const allowedNext = VALID_TRANSITIONS[currentStatus] || [];
    if (!allowedNext.includes(newStatus)) {
      const err = new Error(
        `Invalid status transition from "${currentStatus}" to "${newStatus}". Allowed transitions: ${
          allowedNext.length > 0 ? allowedNext.join(', ') : 'None (Terminal status)'
        }`
      );
      err.statusCode = 400;
      throw err;
    }

    // Atomic transaction for status change + stock restoration if cancelled
    const updated = await prisma.$transaction(async (tx) => {
      // 1. Atomically claim the status transition inside the transaction to prevent concurrent double-cancellation
      const syncedDeliveryStatus = newStatus; // PENDING/CONFIRMED/PROCESSING/SHIPPED/DELIVERED/CANCELLED all exist in DeliveryStatus
      const claimed = await tx.order.updateMany({
        where: {
          id,
          status: currentStatus,
        },
        data: {
          status: newStatus,
          deliveryStatus: syncedDeliveryStatus,
          ...(newStatus === 'SHIPPED' && !order.dispatchedAt ? { dispatchedAt: new Date() } : {}),
          ...(newStatus === 'DELIVERED' ? { deliveredAt: new Date() } : {}),
        },
      });

      if (claimed.count === 0) {
        const err = new Error('Order status was already modified by another request. Please refresh.');
        err.statusCode = 409;
        throw err;
      }

      // 2. If cancelled (and never shipped/delivered/cancelled previously), restore inventory safely
      //    - Regular items: restore physical variant stock
      //    - Pre-Order items: decrement preOrderSoldCount (NEVER inflate physical stock!)
      const restoredItems = [];
      if (newStatus === 'CANCELLED' && !['SHIPPED', 'DELIVERED', 'CANCELLED'].includes(currentStatus)) {
        for (const item of order.items) {
          if (item.isPreOrder) {
            if (item.productId) {
              await tx.product.updateMany({
                where: {
                  id: item.productId,
                  preOrderSoldCount: { gte: item.quantity },
                },
                data: {
                  preOrderSoldCount: { decrement: item.quantity },
                },
              });
            }
            continue;
          }

          if (!item.variantId) continue; // Product/variant previously deleted; preserve order history safely
          const variantExists = await tx.productVariant.findUnique({
            where: { id: item.variantId },
            select: { id: true, stock: true },
          });
          if (!variantExists) continue;

          const updatedVar = await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });

          await tx.inventoryAdjustment.create({
            data: {
              variantId: item.variantId,
              previousStock: updatedVar.stock - item.quantity,
              changedQuantity: item.quantity,
              newStock: updatedVar.stock,
              reason: `Restored from cancelled order #${order.id}`,
              adminId: adminUser.id,
            },
          });
          restoredItems.push({ variantId: item.variantId, quantity: item.quantity });
        }
      }

      // 3. Record status history & return updated order
      const adminLabel = adminUser?.name || adminUser?.email || 'Admin';
      const trimmedNote = String(notes || '').trim();
      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          status: newStatus,
          deliveryStatus: syncedDeliveryStatus,
          notes:
            trimmedNote ||
            (newStatus === 'CANCELLED'
              ? `Order cancelled by ${adminLabel}`
              : `Status updated from ${currentStatus} to ${newStatus} by ${adminLabel}`),
          changedById: adminUser.id,
        },
      });

      const refreshed = await tx.order.findUnique({
        where: { id },
        include: {
          items: true,
          statusHistory: { orderBy: { createdAt: 'desc' } },
        },
      });
      return { refreshed, restoredItems, trimmedNote };
    });

    const { refreshed: updatedOrder, restoredItems, trimmedNote } = updated;

    // 4. Audit log & notifications (failures MUST NOT undo a committed cancellation)
    if (newStatus === 'CANCELLED') {
      await logAdminAction(adminUser.id, 'CANCEL_ORDER', 'Order', id, {
        previousStatus: currentStatus,
        orderType: order.orderType,
        paymentMethod: order.paymentMethod,
        reason: trimmedNote || null,
        restoredItems,
      }).catch(() => {});
    }

    try {
      const notifTitleMap = {
        CONFIRMED: `Order #${order.id} Confirmed`,
        PROCESSING: `Order #${order.id} Packing & Preparing`,
        SHIPPED: `Order #${order.id} Packed & Shipped`,
        DELIVERED: `Order #${order.id} Delivered`,
        CANCELLED: `Order #${order.id} Cancelled`,
      };
      const notifMsgMap = {
        CONFIRMED: `Your order #${order.id} has been confirmed. We are packing and preparing it for the courier.`,
        PROCESSING: `Your order #${order.id} is being packed and prepared for dispatch.`,
        SHIPPED: `Your order #${order.id} has been handed over to the courier and is on its way.`,
        DELIVERED: `Your order #${order.id} has been delivered. Thank you for choosing ClothMart!`,
        CANCELLED: `Your order #${order.id} has been cancelled.${trimmedNote ? ` Reason: ${trimmedNote}` : ''}`,
      };
      await createNotification(order.userId, {
        title: notifTitleMap[newStatus] || `Order #${order.id} Status: ${newStatus}`,
        message: notifMsgMap[newStatus] || `Your order #${order.id} is now ${newStatus.toLowerCase()}.`,
        type: newStatus === 'CANCELLED' ? 'WARNING' : 'INFO',
        link: `/orders/${order.id}`,
      });

      if (newStatus === 'CANCELLED') {
        await notifyAdmins({
          title: `Order #${order.id} Cancelled`,
          message: `Order #${order.id} was cancelled and ${restoredItems.length} variant stock record(s) were restored.`,
          type: 'WARNING',
          link: '/admin/orders',
        });
      }

      // Non-blocking Admin-controlled transactional email
      const statusEmailMap = {
        CONFIRMED: () => notifyOrderEvent('orderConfirmed', order.id, { notes: trimmedNote }),
        PROCESSING: () => notifyOrderEvent('orderProcessing', order.id, { notes: trimmedNote }),
        SHIPPED: () => notifyDeliveryEvent('orderShipped', order.id, { notes: trimmedNote }),
        DELIVERED: () => notifyDeliveryEvent('deliveryCompleted', order.id, { notes: trimmedNote }),
        CANCELLED: () => notifyOrderEvent('orderCancelled', order.id, { notes: trimmedNote }),
      };
      if (statusEmailMap[newStatus]) {
        statusEmailMap[newStatus]().catch(() => {});
      }
    } catch (notifyErr) {
      console.warn('[order.service] Post-status notification failed:', notifyErr.message);
    }

    return updatedOrder;
  } catch (err) {
    if (err.statusCode) throw err;
    console.error('[order.service] updateOrderStatusWorkflow failed:', err.message);
    throw err;
  }
};

/**
 * ── 5. Update Delivery Status, Tracking & Dispatch Info (Admin Only) ──────
 */
export const updateDeliveryStatusWorkflow = async (
  orderId,
  { deliveryStatus, trackingNumber, deliveryPartner, deliveryNotes },
  adminUser
) => {
  const id = parseInt(orderId, 10);
  if (isNaN(id)) {
    const err = new Error('Invalid order ID');
    err.statusCode = 400;
    throw err;
  }

  if (!deliveryStatus || !Object.keys(VALID_DELIVERY_TRANSITIONS).includes(deliveryStatus)) {
    const err = new Error('Invalid delivery status provided');
    err.statusCode = 400;
    throw err;
  }

  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true },
  });

  if (!order) {
    const err = new Error('Order not found');
    err.statusCode = 404;
    throw err;
  }

  const currentDelivery = order.deliveryStatus || 'PENDING';
  const allowedNext = VALID_DELIVERY_TRANSITIONS[currentDelivery] || [];

  // Allow updating tracking/partner/notes on the same status, otherwise enforce transition
  if (deliveryStatus !== currentDelivery && !allowedNext.includes(deliveryStatus)) {
    const err = new Error(
      `Invalid delivery status transition from "${currentDelivery}" to "${deliveryStatus}". Allowed: ${
        allowedNext.length > 0 ? allowedNext.join(', ') : 'None (Terminal delivery state)'
      }`
    );
    err.statusCode = 400;
    throw err;
  }

  // Determine synced OrderStatus (never regress delivered/cancelled)
  let syncedOrderStatus = order.status;
  if (deliveryStatus === 'CONFIRMED' && order.status === 'PENDING') syncedOrderStatus = 'CONFIRMED';
  else if (deliveryStatus === 'PROCESSING' && ['PENDING', 'CONFIRMED'].includes(order.status)) syncedOrderStatus = 'PROCESSING';
  else if (['SHIPPED', 'OUT_FOR_DELIVERY'].includes(deliveryStatus) && !['DELIVERED', 'CANCELLED'].includes(order.status)) {
    syncedOrderStatus = 'SHIPPED';
  } else if (deliveryStatus === 'DELIVERED') syncedOrderStatus = 'DELIVERED';
  else if (deliveryStatus === 'CANCELLED') syncedOrderStatus = 'CANCELLED';

  const cleanTracking = trackingNumber !== undefined ? (trackingNumber?.trim() || null) : order.trackingNumber;
  const cleanPartner = deliveryPartner !== undefined ? (deliveryPartner?.trim() || null) : order.deliveryPartner;
  const cleanNotes = deliveryNotes !== undefined ? (deliveryNotes?.trim() || null) : order.deliveryNotes;

  const updated = await prisma.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: {
        id,
        deliveryStatus: currentDelivery,
      },
      data: {
        status: syncedOrderStatus,
        deliveryStatus,
        trackingNumber: cleanTracking,
        deliveryPartner: cleanPartner,
        deliveryNotes: cleanNotes,
        ...( ['SHIPPED', 'OUT_FOR_DELIVERY'].includes(deliveryStatus) && !order.dispatchedAt
          ? { dispatchedAt: new Date() }
          : {} ),
        ...(deliveryStatus === 'DELIVERED' ? { deliveredAt: new Date() } : {}),
      },
    });

    if (claimed.count === 0) {
      const err = new Error('Order delivery status was already modified by another request. Please refresh.');
      err.statusCode = 409;
      throw err;
    }

    // Restore stock only if cancelling an order that has not already been shipped, delivered, or cancelled
    if (
      deliveryStatus === 'CANCELLED' &&
      !['SHIPPED', 'DELIVERED', 'CANCELLED'].includes(order.status)
    ) {
      for (const item of order.items) {
        if (!item.variantId) continue; // Product/variant previously deleted; skip safely
        const variantExists = await tx.productVariant.findUnique({
          where: { id: item.variantId },
          select: { id: true },
        });
        if (!variantExists) continue;

        const updatedVar = await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });
        await tx.inventoryAdjustment.create({
          data: {
            variantId: item.variantId,
            previousStock: updatedVar.stock - item.quantity,
            changedQuantity: item.quantity,
            newStock: updatedVar.stock,
            reason: `Restored from cancelled delivery #${order.id}`,
            adminId: adminUser.id,
          },
        });
      }
    }

    const historyNote = [
      `Delivery status: ${deliveryStatus.replace(/_/g, ' ')}`,
      cleanPartner ? `Partner: ${cleanPartner}` : null,
      cleanTracking ? `Tracking: ${cleanTracking}` : null,
      cleanNotes ? `Note: ${cleanNotes}` : null,
    ]
      .filter(Boolean)
      .join(' · ');

    await tx.orderStatusHistory.create({
      data: {
        orderId: id,
        status: syncedOrderStatus,
        deliveryStatus,
        notes: historyNote,
        changedById: adminUser.id,
      },
    });

    return tx.order.findUnique({
      where: { id },
      include: {
        items: true,
        statusHistory: {
          include: { changedBy: { select: { id: true, name: true, email: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  });

  await createNotification(order.userId, {
    title: `Order #${order.id} Delivery: ${deliveryStatus.replace(/_/g, ' ')}`,
    message: `Delivery status for Order #${order.id} is now ${deliveryStatus.replace(/_/g, ' ')}${
      cleanTracking ? ` (Tracking: ${cleanTracking})` : ''
    }.`,
    type: ['DELIVERY_FAILED', 'CANCELLED', 'RETURNED'].includes(deliveryStatus) ? 'WARNING' : 'INFO',
    link: `/orders/${order.id}`,
  });

  // Non-blocking Admin-controlled delivery / tracking emails
  const trackingChanged =
    (trackingNumber !== undefined && cleanTracking !== order.trackingNumber) ||
    (deliveryPartner !== undefined && cleanPartner !== order.deliveryPartner);
  if (deliveryStatus !== currentDelivery) {
    const deliveryEmailMap = {
      CONFIRMED: () => notifyOrderEvent('orderConfirmed', order.id, { notes: cleanNotes }),
      PROCESSING: () => notifyOrderEvent('orderProcessing', order.id, { notes: cleanNotes }),
      SHIPPED: () => notifyDeliveryEvent('orderShipped', order.id, { trackingNumber: cleanTracking, deliveryPartner: cleanPartner, notes: cleanNotes }),
      OUT_FOR_DELIVERY: () => notifyDeliveryEvent('outForDelivery', order.id, { trackingNumber: cleanTracking, deliveryPartner: cleanPartner, notes: cleanNotes }),
      DELIVERED: () => notifyDeliveryEvent('deliveryCompleted', order.id, { trackingNumber: cleanTracking, deliveryPartner: cleanPartner, notes: cleanNotes }),
      DELIVERY_FAILED: () => notifyDeliveryEvent('deliveryFailed', order.id, { trackingNumber: cleanTracking, deliveryPartner: cleanPartner, notes: cleanNotes }),
      CANCELLED: () => notifyOrderEvent('orderCancelled', order.id, { notes: cleanNotes }),
    };
    if (deliveryEmailMap[deliveryStatus]) {
      deliveryEmailMap[deliveryStatus]().catch(() => {});
    }
  } else if (trackingChanged) {
    notifyDeliveryEvent('trackingUpdated', order.id, {
      trackingNumber: cleanTracking,
      deliveryPartner: cleanPartner,
      notes: cleanNotes,
    }).catch(() => {});
  }

  return {
    ...updated,
    totalAmount: Number(updated.totalAmount),
  };
};
