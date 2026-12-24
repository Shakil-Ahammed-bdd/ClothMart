// backend/src/services/reservation.service.js
// Authoritative PostgreSQL temporary stock reservation service for Retail & Wholesale carts.

import prisma from '../config/prismaClient.js';

const ensureReservationDelegate = (client = prisma) => {
  if (!client?.stockReservation) {
    const err = new Error(
      'PrismaClient is out of date (missing stockReservation delegate). Run "npx prisma generate" and restart the backend server.'
    );
    err.statusCode = 500;
    throw err;
  }
  return client.stockReservation;
};

export const getReservationTimeoutMinutes = () =>
  Math.max(1, parseInt(process.env.RESERVATION_TIMEOUT_MINUTES, 10) || 15);

export const getReservationTimeoutMs = () =>
  getReservationTimeoutMinutes() * 60 * 1000;

const SESSION_KEY_REGEX = /^[a-zA-Z0-9_-]{24,128}$/;

export const validateOwner = ({ userId, sessionKey }) => {
  if (userId) return { userId: Number(userId), sessionKey: null };
  if (sessionKey && SESSION_KEY_REGEX.test(String(sessionKey))) {
    return { userId: null, sessionKey: String(sessionKey) };
  }
  const err = new Error('A valid user session or guest cart key is required for stock reservation.');
  err.statusCode = 400;
  throw err;
};

const buildOwnerWhere = ({ userId, sessionKey }) =>
  userId ? { userId: Number(userId) } : { userId: null, sessionKey: String(sessionKey) };

/**
 * Idempotently expire all ACTIVE reservations whose expiresAt has passed.
 * Safe to run concurrently, on startup, on interval, and before stock queries.
 */
export const releaseExpiredReservations = async (tx = prisma) => {
  try {
    const res = await tx.stockReservation.updateMany({
      where: {
        status: 'ACTIVE',
        expiresAt: { lte: new Date() },
      },
      data: { status: 'EXPIRED' },
    });
    return res.count;
  } catch {
    return 0;
  }
};

/**
 * Compute active reserved quantities grouped by variantId.
 */
export const getActiveReservedByVariantIds = async (
  variantIds = [],
  { excludeUserId = null, excludeSessionKey = null, tx = prisma, skipExpire = false } = {}
) => {
  const cleanIds = [...new Set(variantIds.map((id) => parseInt(id, 10)).filter((id) => !Number.isNaN(id)))];
  if (cleanIds.length === 0) return new Map();

  if (!skipExpire) {
    await releaseExpiredReservations(tx);
  }

  const where = {
    variantId: { in: cleanIds },
    status: 'ACTIVE',
    expiresAt: { gt: new Date() },
  };

  if (excludeUserId) {
    where.NOT = { userId: Number(excludeUserId) };
  } else if (excludeSessionKey && SESSION_KEY_REGEX.test(String(excludeSessionKey))) {
    where.NOT = { userId: null, sessionKey: String(excludeSessionKey) };
  }

  try {
    const grouped = await tx.stockReservation.groupBy({
      by: ['variantId'],
      where,
      _sum: { quantity: true },
    });

    const map = new Map();
    for (const row of grouped) {
      map.set(row.variantId, row._sum?.quantity || 0);
    }
    return map;
  } catch {
    return new Map();
  }
};

/**
 * Reserve stock for one or more variants atomically using PostgreSQL row locks.
 */
export const reserveItems = async ({
  userId = null,
  userRole = null,
  sessionKey = null,
  orderType = 'RETAIL',
  mode = 'add', // 'add' | 'set'
  items = [],
}) => {
  const owner = validateOwner({ userId, sessionKey });

  if (orderType === 'WHOLESALE' && userRole !== 'WHOLESALE_CUSTOMER' && userRole !== 'ADMIN') {
    const err = new Error('Only approved wholesale customers can reserve wholesale quantities.');
    err.statusCode = 403;
    throw err;
  }

  if (!Array.isArray(items) || items.length === 0) {
    const err = new Error('At least one variant item is required to reserve.');
    err.statusCode = 400;
    throw err;
  }

  // Aggregate duplicate variant lines in same request
  const qtyByVariant = new Map();
  for (const item of items) {
    const vId = parseInt(item.variantId, 10);
    const q = parseInt(item.quantity, 10);
    if (Number.isNaN(vId) || Number.isNaN(q) || q <= 0) {
      const err = new Error('Invalid variant ID or quantity.');
      err.statusCode = 400;
      throw err;
    }
    qtyByVariant.set(vId, (qtyByVariant.get(vId) || 0) + q);
  }
  const variantIds = Array.from(qtyByVariant.keys());
  const now = new Date();
  const expiresAt = new Date(now.getTime() + getReservationTimeoutMs());

  return prisma.$transaction(async (tx) => {
    await releaseExpiredReservations(tx);

    // Lock the requested variant rows to prevent concurrent reservation races
    await tx.$queryRaw`
      SELECT id FROM product_variants
      WHERE id = ANY(${variantIds}::int[])
      FOR UPDATE
    `;

    const ownerWhere = buildOwnerWhere(owner);
    const [variants, ownActive, otherReservedMap] = await Promise.all([
      tx.productVariant.findMany({
        where: { id: { in: variantIds } },
        include: { product: true },
      }),
      tx.stockReservation.findMany({
        where: {
          ...ownerWhere,
          variantId: { in: variantIds },
          status: 'ACTIVE',
          expiresAt: { gt: now },
        },
      }),
      getActiveReservedByVariantIds(variantIds, {
        excludeUserId: owner.userId,
        excludeSessionKey: owner.sessionKey,
        tx,
        skipExpire: true,
      }),
    ]);

    if (variants.length !== variantIds.length) {
      const err = new Error('One or more selected product variants do not exist.');
      err.statusCode = 404;
      throw err;
    }

    const ownMap = new Map();
    for (const r of ownActive) {
      ownMap.set(r.variantId, (ownMap.get(r.variantId) || 0) + r.quantity);
    }

    const results = [];
    const availability = {};

    for (const [vId, reqQty] of qtyByVariant.entries()) {
      const variant = variants.find((v) => v.id === vId);
      const product = variant.product;
      const existingOwnQty = ownMap.get(vId) || 0;
      const targetQty = mode === 'set' ? reqQty : existingOwnQty + reqQty;

      if (orderType === 'WHOLESALE') {
        const moq = product.moq || 1;
        if (targetQty < moq) {
          const err = new Error(`"${product.name}" requires Minimum Order Quantity (MOQ) of ${moq} units.`);
          err.statusCode = 400;
          throw err;
        }
      }

      const otherReserved = otherReservedMap.get(vId) || 0;
      const maxAvailableForOwner = Math.max(0, variant.stock - otherReserved);

      if (targetQty > maxAvailableForOwner) {
        const err = new Error(
          `Insufficient available stock for "${product.name}" (${variant.size} / ${variant.color}). Available: ${maxAvailableForOwner}, Requested: ${targetQty}.`
        );
        err.statusCode = 400;
        throw err;
      }

      // Close previous active rows for this owner+variant and store a single fresh ACTIVE reservation
      await tx.stockReservation.updateMany({
        where: { ...ownerWhere, variantId: vId, status: 'ACTIVE' },
        data: { status: 'RELEASED' },
      });

      const created = await tx.stockReservation.create({
        data: {
          userId: owner.userId,
          sessionKey: owner.sessionKey,
          productId: product.id,
          variantId: vId,
          orderType,
          quantity: targetQty,
          status: 'ACTIVE',
          expiresAt,
        },
      });

      results.push(created);
      availability[vId] = {
        physicalStock: variant.stock,
        reservedTotal: otherReserved + targetQty,
        ownReserved: targetQty,
        availableStock: Math.max(0, variant.stock - otherReserved - targetQty),
      };
    }

    return {
      reservations: results,
      expiresAt,
      timeoutMinutes: getReservationTimeoutMinutes(),
      availability,
    };
  });
};

/**
 * Release a single variant reservation for the current owner.
 */
export const releaseVariantReservation = async ({ userId = null, sessionKey = null, variantId }) => {
  const owner = validateOwner({ userId, sessionKey });
  const vId = parseInt(variantId, 10);
  if (Number.isNaN(vId)) {
    const err = new Error('Invalid variant ID.');
    err.statusCode = 400;
    throw err;
  }

  const res = await prisma.stockReservation.updateMany({
    where: {
      ...buildOwnerWhere(owner),
      variantId: vId,
      status: 'ACTIVE',
    },
    data: { status: 'RELEASED' },
  });

  return { releasedCount: res.count };
};

/**
 * Get active and recently expired reservations for the current owner.
 */
export const getOwnerReservations = async ({ userId = null, sessionKey = null }) => {
  const owner = validateOwner({ userId, sessionKey });
  await releaseExpiredReservations();

  const ownerWhere = buildOwnerWhere(owner);
  const [active, expired] = await Promise.all([
    prisma.stockReservation.findMany({
      where: { ...ownerWhere, status: 'ACTIVE', expiresAt: { gt: new Date() } },
      include: {
        variant: { select: { id: true, size: true, color: true, stock: true } },
        product: { select: { id: true, name: true, slug: true, retailPrice: true, wholesalePrice: true, moq: true } },
      },
      orderBy: { expiresAt: 'asc' },
    }),
    prisma.stockReservation.findMany({
      where: {
        ...ownerWhere,
        status: 'EXPIRED',
        expiresAt: { gt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
      select: { id: true, variantId: true, quantity: true, expiresAt: true },
      orderBy: { expiresAt: 'desc' },
      take: 20,
    }),
  ]);

  return {
    active,
    hasExpired: expired.length > 0 && active.length === 0,
    expired,
    timeoutMinutes: getReservationTimeoutMinutes(),
  };
};

/**
 * Merge guest cart reservations safely into authenticated user on login.
 */
export const mergeGuestReservations = async ({ userId, sessionKey }) => {
  if (!userId || !sessionKey || !SESSION_KEY_REGEX.test(String(sessionKey))) {
    return { mergedCount: 0 };
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + getReservationTimeoutMs());

  return prisma.$transaction(async (tx) => {
    await releaseExpiredReservations(tx);

    const guestRows = await tx.stockReservation.findMany({
      where: { userId: null, sessionKey: String(sessionKey), status: 'ACTIVE', expiresAt: { gt: now } },
    });

    if (guestRows.length === 0) return { mergedCount: 0 };

    const variantIds = [...new Set(guestRows.map((r) => r.variantId))];
    await tx.$queryRaw`
      SELECT id FROM product_variants
      WHERE id = ANY(${variantIds}::int[])
      FOR UPDATE
    `;

    const [variants, otherReservedMap] = await Promise.all([
      tx.productVariant.findMany({ where: { id: { in: variantIds } } }),
      getActiveReservedByVariantIds(variantIds, {
        excludeUserId: userId,
        excludeSessionKey: sessionKey,
        tx,
        skipExpire: true,
      }),
    ]);

    let mergedCount = 0;
    for (const gRow of guestRows) {
      const variant = variants.find((v) => v.id === gRow.variantId);
      if (!variant) continue;

      const userActive = await tx.stockReservation.findMany({
        where: { userId: Number(userId), variantId: gRow.variantId, status: 'ACTIVE', expiresAt: { gt: now } },
      });
      const existingUserQty = userActive.reduce((s, r) => s + r.quantity, 0);
      const otherReserved = otherReservedMap.get(gRow.variantId) || 0;
      const maxAllowed = Math.max(0, variant.stock - otherReserved);
      const finalQty = Math.min(maxAllowed, existingUserQty + gRow.quantity);

      // Mark guest row and previous user rows released, then write consolidated user reservation if > 0
      await tx.stockReservation.updateMany({
        where: { id: gRow.id },
        data: { status: 'RELEASED' },
      });
      await tx.stockReservation.updateMany({
        where: { userId: Number(userId), variantId: gRow.variantId, status: 'ACTIVE' },
        data: { status: 'RELEASED' },
      });

      if (finalQty > 0) {
        await tx.stockReservation.create({
          data: {
            userId: Number(userId),
            sessionKey: null,
            productId: gRow.productId,
            variantId: gRow.variantId,
            orderType: gRow.orderType,
            quantity: finalQty,
            status: 'ACTIVE',
            expiresAt,
          },
        });
        mergedCount++;
      }
    }

    return { mergedCount, expiresAt };
  });
};
