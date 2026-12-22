// backend/src/services/adminOperations.service.js
// Real PostgreSQL services for Admin Global Search, Coupons/Campaigns, Finance Overview, and Audit Logs.

import prisma from '../config/prismaClient.js';

export const logAdminAction = async (adminId, action, entityType, entityId = null, details = null) => {
  try {
    await prisma.auditLog.create({
      data: {
        adminId: adminId ? Number(adminId) : null,
        action,
        entityType,
        entityId: entityId !== null && entityId !== undefined ? String(entityId) : null,
        details: details || undefined,
      },
    });
  } catch (err) {
    console.warn('[auditLog] failed:', err.message);
  }
};

export const globalAdminSearch = async (query) => {
  const q = String(query || '').trim();
  if (!q) return { products: [], orders: [], customers: [] };

  const numericId = /^\d+$/.test(q) ? parseInt(q, 10) : null;

  const [products, orders, customers] = await Promise.all([
    prisma.product.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { slug: { contains: q, mode: 'insensitive' } },
        ],
      },
      take: 5,
      select: { id: true, name: true, slug: true, retailPrice: true, isActive: true },
    }),
    prisma.order.findMany({
      where: {
        OR: [
          ...(numericId ? [{ id: numericId }] : []),
          { trackingNumber: { contains: q, mode: 'insensitive' } },
          { user: { name: { contains: q, mode: 'insensitive' } } },
        ],
      },
      take: 5,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        orderType: true,
        status: true,
        deliveryStatus: true,
        totalAmount: true,
        user: { select: { name: true, email: true } },
      },
    }),
    prisma.user.findMany({
      where: {
        role: { in: ['CUSTOMER', 'WHOLESALE_CUSTOMER'] },
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
        ],
      },
      take: 5,
      select: { id: true, name: true, email: true, role: true, isActive: true },
    }),
  ]);

  return { products, orders, customers };
};

// ── Coupons & Campaigns ───────────────────────────────────────────────
export const listCoupons = async () => {
  return prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
};

export const createCoupon = async (payload, adminId) => {
  const code = String(payload.code || '').trim().toUpperCase();
  const discountType = payload.discountType === 'FIXED' ? 'FIXED' : 'PERCENT';
  const discountValue = Number(payload.discountValue);

  if (code.length < 3 || Number.isNaN(discountValue) || discountValue <= 0) {
    const err = new Error('Coupon code (min 3 chars) and positive discount value are required.');
    err.statusCode = 400;
    throw err;
  }
  if (discountType === 'PERCENT' && discountValue > 100) {
    const err = new Error('Percentage discount cannot exceed 100%.');
    err.statusCode = 400;
    throw err;
  }

  const coupon = await prisma.coupon.create({
    data: {
      code,
      discountType,
      discountValue,
      minOrderAmount: Math.max(0, Number(payload.minOrderAmount || 0)),
      usageLimit: payload.usageLimit ? Math.max(1, parseInt(payload.usageLimit, 10)) : null,
      appliesTo: ['ALL', 'RETAIL', 'WHOLESALE'].includes(payload.appliesTo) ? payload.appliesTo : 'ALL',
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
      startsAt: payload.startsAt ? new Date(payload.startsAt) : null,
      expiresAt: payload.expiresAt ? new Date(payload.expiresAt) : null,
    },
  });

  await logAdminAction(adminId, 'CREATE_COUPON', 'Coupon', coupon.id, { code: coupon.code });
  return coupon;
};

export const updateCoupon = async (id, payload, adminId) => {
  const cid = Number(id);
  const data = {};
  if (payload.isActive !== undefined) data.isActive = Boolean(payload.isActive);
  if (payload.discountValue !== undefined) data.discountValue = Number(payload.discountValue);
  if (payload.minOrderAmount !== undefined) data.minOrderAmount = Number(payload.minOrderAmount);
  if (payload.usageLimit !== undefined) data.usageLimit = payload.usageLimit ? parseInt(payload.usageLimit, 10) : null;

  const updated = await prisma.coupon.update({ where: { id: cid }, data });
  await logAdminAction(adminId, 'UPDATE_COUPON', 'Coupon', cid, data);
  return updated;
};

export const deleteCoupon = async (id, adminId) => {
  const cid = Number(id);
  await prisma.coupon.delete({ where: { id: cid } });
  await logAdminAction(adminId, 'DELETE_COUPON', 'Coupon', cid);
  return { deleted: true, id: cid };
};

// ── Finance & Transactions Overview ──────────────────────────────────
export const getFinanceOverview = async () => {
  const [orders, returnRefunds] = await Promise.all([
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        orderType: true,
        status: true,
        deliveryStatus: true,
        paymentMethod: true,
        totalAmount: true,
        createdAt: true,
        user: { select: { name: true, email: true } },
      },
    }),
    prisma.returnRequest.findMany({
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        user: { select: { name: true, email: true } },
        order: { select: { id: true, totalAmount: true } },
      },
    }),
  ]);

  let grossNonCancelled = 0;
  let deliveredRevenue = 0;
  let pendingCodAmount = 0;
  let cancelledAmount = 0;

  for (const o of orders) {
    const amt = Number(o.totalAmount || 0);
    if (o.status === 'CANCELLED') {
      cancelledAmount += amt;
    } else {
      grossNonCancelled += amt;
      if (o.status === 'DELIVERED' || o.deliveryStatus === 'DELIVERED') {
        deliveredRevenue += amt;
      } else {
        pendingCodAmount += amt;
      }
    }
  }

  return {
    summary: {
      grossNonCancelled,
      deliveredRevenue,
      pendingCodAmount,
      cancelledAmount,
      refundRequestsCount: returnRefunds.filter((r) => r.type === 'RETURN').length,
    },
    transactions: orders,
    refundRecords: returnRefunds,
  };
};

const FINANCE_ENTITY_TYPES = [
  'BusinessInvestment',
  'BusinessExpense',
  'ProductProcurement',
  'FinanceCashEntry',
];

// ── Audit Logs ───────────────────────────────────────────────────────
export const listAuditLogs = async ({ includeFinance = false } = {}) => {
  return prisma.auditLog.findMany({
    ...(includeFinance
      ? {}
      : { where: { entityType: { notIn: FINANCE_ENTITY_TYPES } } }),
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      admin: { select: { id: true, name: true, email: true } },
    },
  });
};
