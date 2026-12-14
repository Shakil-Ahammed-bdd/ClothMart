// backend/src/controllers/order.controller.js
// Order processing and customer order management controller.

import * as orderService from '../services/order.service.js';
import prisma from '../config/prismaClient.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

/**
 * ── 1. Create Order (Checkout) ─────────────────────────────────────────
 * POST /api/orders
 */
export const createOrder = async (req, res, next) => {
  try {
    const { orderType, items, shippingAddress, paymentMethod, notes, couponCode, requireReservation } = req.body;
    const order = await orderService.createOrder({
      userId: req.user.id,
      userRole: req.user.role,
      wholesaleStatus: req.user.wholesaleStatus,
      orderType,
      items,
      shippingAddress,
      paymentMethod,
      notes,
      couponCode,
      requireReservation: Boolean(requireReservation),
    });

    sendSuccess(res, order, 'Order placed successfully', 201);
  } catch (err) {
    next(err);
  }
};

/**
 * ── 1b. Validate Coupon Code for Checkout ──────────────────────────────
 * POST /api/orders/validate-coupon
 */
export const validateCoupon = async (req, res, next) => {
  try {
    const { code, orderType, subtotal } = req.body;
    const result = await orderService.validateCouponForOrder({
      code,
      orderType,
      subtotal,
    });
    sendSuccess(
      res,
      {
        code: result.code,
        discountType: result.discountType,
        discountValue: result.discountValue,
        discountAmount: result.discountAmount,
        finalTotal: result.finalTotal,
      },
      'Coupon applied successfully'
    );
  } catch (err) {
    next(err);
  }
};

/**
 * ── 2. Get Logged-in Customer's Orders ─────────────────────────────────
 * GET /api/orders/my-orders
 */
export const getMyOrders = async (req, res, next) => {
  try {
    const { orderType, page, limit } = req.query;
    const result = await orderService.getMyOrders(req.user.id, {
      orderType,
      page,
      limit,
    });

    sendSuccess(res, result, 'Customer orders retrieved successfully');
  } catch (err) {
    next(err);
  }
};

/**
 * ── 3. Get Single Order Details (Customer / Scoped) ────────────────────
 * GET /api/orders/my-orders/:id
 */
export const getMyOrderById = async (req, res, next) => {
  try {
    const order = await orderService.getOrderById(req.params.id, req.user);
    sendSuccess(res, order, 'Order details retrieved successfully');
  } catch (err) {
    next(err);
  }
};

/**
 * ── 4. Guest-safe Order Tracking (requires orderId + matching phone/email) ──
 * POST /api/orders/track
 */
export const trackOrder = async (req, res, next) => {
  try {
    const orderId = Number(req.body?.orderId);
    const contact = String(req.body?.contact || '').trim().toLowerCase();
    if (!orderId || !contact) {
      return sendError(res, 'Order ID and your email or phone number are required to track an order.', 400);
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: { select: { email: true, phone: true } },
        statusHistory: { orderBy: { createdAt: 'asc' } },
        items: { select: { id: true, productName: true, variantSize: true, variantColor: true, quantity: true } },
        shipments: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            provider: true,
            consignmentId: true,
            trackingCode: true,
            trackingUrl: true,
            status: true,
            providerStatus: true,
            bookedAt: true,
            lastSyncedAt: true,
            statusHistory: {
              orderBy: { createdAt: 'desc' },
              select: { id: true, status: true, providerStatus: true, message: true, createdAt: true },
            },
          },
        },
      },
    });

    if (!order) {
      return sendError(res, 'No matching order found. Please check your Order ID and contact details.', 404);
    }

    const shipPhone = String(order.shippingAddress?.phone || '').trim().toLowerCase();
    const userPhone = String(order.user?.phone || '').trim().toLowerCase();
    const userEmail = String(order.user?.email || '').trim().toLowerCase();

    if (contact !== userEmail && contact !== shipPhone && contact !== userPhone) {
      return sendError(res, 'Order ID and contact details do not match.', 403);
    }

    return sendSuccess(res, {
      id: order.id,
      orderType: order.orderType,
      status: order.status,
      deliveryStatus: order.deliveryStatus,
      trackingNumber: order.trackingNumber,
      deliveryPartner: order.deliveryPartner,
      deliveryNotes: order.deliveryNotes,
      dispatchedAt: order.dispatchedAt,
      deliveredAt: order.deliveredAt,
      createdAt: order.createdAt,
      totalAmount: order.totalAmount,
      items: order.items,
      statusHistory: order.statusHistory,
      activeShipment: order.shipments?.[0] || null,
    }, 'Order tracking retrieved');
  } catch (err) {
    next(err);
  }
};

/**
 * ── 5. Get Active Coupons Available to Authenticated Customer ───────────
 * GET /api/orders/available-coupons
 */
export const getAvailableCoupons = async (req, res, next) => {
  try {
    const channel = req.user.role === 'WHOLESALE_CUSTOMER' ? 'WHOLESALE' : 'RETAIL';
    const now = new Date();
    const [coupons, myOrders] = await Promise.all([
      prisma.coupon.findMany({
        where: {
          isActive: true,
          appliesTo: { in: ['ALL', channel] },
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ expiresAt: null }, { expiresAt: { gte: now } }] },
          ],
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.order.findMany({
        where: { userId: req.user.id, notes: { contains: '[Coupon:' } },
        select: { id: true, totalAmount: true, notes: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    const availableCoupons = coupons
      .filter((c) => c.usageLimit === null || c.usedCount < c.usageLimit)
      .map((c) => ({
        id: c.id,
        code: c.code,
        discountType: c.discountType,
        discountValue: Number(c.discountValue),
        minOrderAmount: Number(c.minOrderAmount || 0),
        appliesTo: c.appliesTo,
        expiresAt: c.expiresAt,
      }));

    const appliedCoupons = myOrders.map((o) => {
      const match = String(o.notes || '').match(/\[Coupon:\s*([^,\]]+),\s*Discount:\s*([^\]]+)\]/);
      return {
        orderId: o.id,
        code: match?.[1] || 'APPLIED',
        discountLabel: match?.[2] || '',
        orderTotal: Number(o.totalAmount),
        createdAt: o.createdAt,
      };
    });

    sendSuccess(res, { availableCoupons, appliedCoupons }, 'Coupons retrieved successfully');
  } catch (err) {
    next(err);
  }
};
