// backend/src/controllers/preOrder.controller.js
// Admin Pre-Order Management endpoints reusing existing Product & Order tables.

import prisma from '../config/prismaClient.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import {
  PRE_ORDER_FULFILLMENT_STAGES,
  VALID_PRE_ORDER_STAGE_KEYS,
  serializePreOrderFields,
} from '../utils/preOrder.js';
import { createNotification } from '../services/notification.service.js';

/**
 * GET /api/admin/pre-orders
 * Returns Pre-Order products, summary metrics, and Pre-Order orders.
 */
export const getAdminPreOrdersOverview = async (req, res, next) => {
  try {
    const { status, productId, search } = req.query;

    const orderWhere = {
      isPreOrder: true,
      ...(status && status !== 'ALL' ? { status } : {}),
      ...(productId
        ? { items: { some: { productId: parseInt(productId, 10) } } }
        : {}),
      ...(search && String(search).trim()
        ? {
            OR: [
              { user: { name: { contains: String(search).trim(), mode: 'insensitive' } } },
              { user: { email: { contains: String(search).trim(), mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [products, orders] = await Promise.all([
      prisma.product.findMany({
        where: { isPreOrder: true },
        orderBy: { createdAt: 'desc' },
        include: {
          category: { select: { id: true, name: true, slug: true } },
          images: { orderBy: { isPrimary: 'desc' }, take: 1 },
          variants: { select: { id: true, size: true, color: true, stock: true } },
        },
      }),
      prisma.order.findMany({
        where: orderWhere,
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
          items: {
            select: {
              id: true,
              productId: true,
              productName: true,
              variantSize: true,
              variantColor: true,
              quantity: true,
              unitPrice: true,
              subtotal: true,
              isPreOrder: true,
              preOrderExpectedArrival: true,
            },
          },
        },
      }),
    ]);

    const serializedProducts = products.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      category: p.category,
      imageUrl: p.images?.[0]?.url || null,
      retailPrice: Number(p.retailPrice),
      wholesalePrice: Number(p.wholesalePrice),
      moq: p.moq,
      showOnRetail: p.showOnRetail,
      showOnWholesale: p.showOnWholesale,
      isActive: p.isActive,
      physicalStock: (p.variants || []).reduce((sum, v) => sum + (v.stock || 0), 0),
      ...serializePreOrderFields(p),
    }));

    const summary = {
      totalPreOrderProducts: serializedProducts.length,
      openPreOrderProducts: serializedProducts.filter((p) => p.preOrderOpen).length,
      totalCommittedUnits: serializedProducts.reduce((sum, p) => sum + p.preOrderSoldCount, 0),
      totalPreOrderOrders: orders.length,
      pendingOrders: orders.filter((o) => o.status === 'PENDING').length,
      confirmedOrders: orders.filter((o) => o.status === 'CONFIRMED').length,
      awaitingArrivalOrders: orders.filter((o) =>
        ['PRE_ORDER_RECEIVED', 'PRE_ORDER_CONFIRMED', 'AWAITING_ARRIVAL'].includes(
          o.preOrderFulfillmentStage || 'PRE_ORDER_RECEIVED'
        )
      ).length,
    };

    return sendSuccess(
      res,
      {
        summary,
        stages: PRE_ORDER_FULFILLMENT_STAGES,
        products: serializedProducts,
        orders,
      },
      'Pre-Order overview retrieved'
    );
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/admin/pre-orders/orders/:id
 * Updates Pre-Order fulfillment stage and/or expected arrival date.
 */
export const updatePreOrderOrder = async (req, res, next) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (Number.isNaN(orderId)) {
      return sendError(res, 'Invalid order ID.', 400);
    }

    const existing = await prisma.order.findUnique({ where: { id: orderId } });
    if (!existing || !existing.isPreOrder) {
      return sendError(res, 'Pre-Order not found.', 404);
    }

    const updateData = {};
    const { preOrderFulfillmentStage, preOrderExpectedArrival, notes } = req.body || {};

    if (preOrderFulfillmentStage !== undefined) {
      if (!VALID_PRE_ORDER_STAGE_KEYS.has(preOrderFulfillmentStage)) {
        return sendError(res, 'Invalid Pre-Order fulfillment stage.', 400);
      }
      updateData.preOrderFulfillmentStage = preOrderFulfillmentStage;
    }

    if (preOrderExpectedArrival !== undefined) {
      if (!preOrderExpectedArrival) {
        updateData.preOrderExpectedArrival = null;
      } else {
        const parsed = new Date(preOrderExpectedArrival);
        if (Number.isNaN(parsed.getTime())) {
          return sendError(res, 'Invalid expected arrival date.', 400);
        }
        updateData.preOrderExpectedArrival = parsed;
      }
    }

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: updateData,
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        items: true,
      },
    });

    // Non-blocking customer notification when arrival date changes or stage updates
    const stageMeta = PRE_ORDER_FULFILLMENT_STAGES.find(
      (s) => s.key === updateData.preOrderFulfillmentStage
    );
    const notifTitle =
      updateData.preOrderFulfillmentStage === 'PRODUCT_ARRIVED'
        ? `Your Pre-Order #${orderId} Product Has Arrived!`
        : `Pre-Order #${orderId} Updated`;
    const notifParts = [];
    if (stageMeta) notifParts.push(`Stage: ${stageMeta.label}.`);
    if (updateData.preOrderExpectedArrival) {
      notifParts.push(
        `Expected Arrival: ${new Date(updateData.preOrderExpectedArrival).toLocaleDateString()}.`
      );
    }
    if (notes && String(notes).trim()) notifParts.push(String(notes).trim());

    if (notifParts.length > 0) {
      createNotification(updated.userId, {
        title: notifTitle,
        message: notifParts.join(' '),
        type: 'INFO',
        link: `/orders/${orderId}`,
      }).catch(() => {});
    }

    return sendSuccess(res, updated, 'Pre-Order updated successfully');
  } catch (err) {
    next(err);
  }
};
