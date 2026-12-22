// backend/src/services/inventory.service.js
// Business logic for Product Variant Stock Management, Low Stock Alerts, and Audit Logging.

import prisma from '../config/prismaClient.js';
import { SAMPLE_RETAIL_PRODUCTS } from './product.service.js';
import { getActiveReservedByVariantIds } from './reservation.service.js';

export const LOW_STOCK_THRESHOLD = 10;

const getVisibilityLabel = (product) => {
  const retail = product?.showOnRetail !== false;
  const wholesale = product?.showOnWholesale !== false;
  if (retail && wholesale) return 'Both';
  if (retail) return 'Retail';
  if (wholesale) return 'Wholesale';
  return 'Hidden';
};

/**
 * Single source of truth for Low Stock Alerts across Dashboard & Inventory.
 * Uses physical stock minus active (unexpired) reservations.
 */
export const getLowStockVariantsSummary = async (threshold = LOW_STOCK_THRESHOLD) => {
  const lowStockThreshold = Number.isFinite(parseInt(threshold, 10))
    ? Math.max(0, parseInt(threshold, 10))
    : LOW_STOCK_THRESHOLD;

  const variants = await prisma.productVariant.findMany({
    where: {
      product: { isActive: true },
    },
    orderBy: [{ stock: 'asc' }, { id: 'asc' }],
    include: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          showOnRetail: true,
          showOnWholesale: true,
          category: { select: { id: true, name: true } },
          retailPrice: true,
          wholesalePrice: true,
          images: { orderBy: { isPrimary: 'desc' }, take: 1 },
        },
      },
    },
  });

  const reservedMap = await getActiveReservedByVariantIds(variants.map((v) => v.id));

  const alerts = [];
  for (const v of variants) {
    const physicalStock = Number(v.stock || 0);
    const reservedStock = Number(reservedMap.get(v.id) || 0);
    const availableStock = Math.max(0, physicalStock - reservedStock);

    if (availableStock <= lowStockThreshold) {
      alerts.push({
        id: v.id,
        variantId: v.id,
        productId: v.productId,
        productName: v.product?.name || 'Unnamed Product',
        productSlug: v.product?.slug || '',
        categoryName: v.product?.category?.name || 'Uncategorized',
        imageUrl: v.product?.images?.[0]?.url || '',
        sku: v.sku || null,
        size: v.size,
        color: v.color,
        stock: availableStock,
        physicalStock,
        reservedStock,
        availableStock,
        threshold: lowStockThreshold,
        isLowStock: true,
        isOutOfStock: availableStock <= 0,
        status: availableStock <= 0 ? 'OUT_OF_STOCK' : 'LOW_STOCK',
        showOnRetail: v.product?.showOnRetail !== false,
        showOnWholesale: v.product?.showOnWholesale !== false,
        visibility: getVisibilityLabel(v.product),
        retailPrice: Number(v.product?.retailPrice || 0),
        wholesalePrice: Number(v.product?.wholesalePrice || 0),
      });
    }
  }

  alerts.sort((a, b) => a.availableStock - b.availableStock || a.id - b.id);

  return {
    count: alerts.length,
    threshold: lowStockThreshold,
    alerts,
  };
};

// In-memory fallback for offline/development environment
const fallbackAdjustments = [];

// Flatten all initial fallback variants for fast retrieval
const fallbackVariants = [];
SAMPLE_RETAIL_PRODUCTS.forEach((prod) => {
  if (prod.variants) {
    prod.variants.forEach((v) => {
      fallbackVariants.push({
        ...v,
        productId: prod.id,
        productName: prod.name,
        categoryName: prod.category?.name || 'General',
        sku: v.sku || `SKU-${prod.id}-${v.id}`,
      });
    });
  }
});

/**
 * ── 1. Get Inventory List with Filtering & Low Stock Warning ───────────
 */
export const getInventory = async ({
  search,
  productId,
  size,
  color,
  lowStockOnly = false,
  threshold = 10,
  page = 1,
  limit = 20,
} = {}) => {
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;
  const lowStockThreshold = Number.isFinite(parseInt(threshold, 10))
    ? Math.max(0, parseInt(threshold, 10))
    : LOW_STOCK_THRESHOLD;

  try {
    const where = {};

    if (productId) {
      where.productId = parseInt(productId, 10);
    }

    if (size) {
      where.size = { equals: size, mode: 'insensitive' };
    }

    if (color) {
      where.color = { equals: color, mode: 'insensitive' };
    }

    if (search) {
      where.OR = [
        { sku: { contains: search, mode: 'insensitive' } },
        { size: { contains: search, mode: 'insensitive' } },
        { color: { contains: search, mode: 'insensitive' } },
        { product: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const isLowStockFilter = lowStockOnly === true || lowStockOnly === 'true';

    const [allMatchingVariants, lowStockSummary] = await Promise.all([
      prisma.productVariant.findMany({
        where,
        orderBy: [{ stock: 'asc' }, { id: 'asc' }],
        include: {
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              isActive: true,
              showOnRetail: true,
              showOnWholesale: true,
              category: { select: { id: true, name: true } },
              retailPrice: true,
              wholesalePrice: true,
              images: { orderBy: { isPrimary: 'desc' }, take: 1 },
            },
          },
        },
      }),
      getLowStockVariantsSummary(lowStockThreshold),
    ]);

    const reservedMap = await getActiveReservedByVariantIds(allMatchingVariants.map((v) => v.id));

    let formattedAll = allMatchingVariants.map((v) => {
      const physicalStock = Number(v.stock || 0);
      const reservedStock = Number(reservedMap.get(v.id) || 0);
      const availableStock = Math.max(0, physicalStock - reservedStock);
      return {
        id: v.id,
        productId: v.productId,
        productName: v.product?.name,
        productSlug: v.product?.slug,
        categoryName: v.product?.category?.name,
        imageUrl: v.product?.images?.[0]?.url || '',
        sku: v.sku,
        size: v.size,
        color: v.color,
        stock: physicalStock,
        physicalStock,
        reservedStock,
        availableStock,
        threshold: lowStockThreshold,
        retailPrice: Number(v.product?.retailPrice || 0),
        wholesalePrice: Number(v.product?.wholesalePrice || 0),
        showOnRetail: v.product?.showOnRetail !== false,
        showOnWholesale: v.product?.showOnWholesale !== false,
        visibility: getVisibilityLabel(v.product),
        isLowStock: availableStock <= lowStockThreshold,
        isOutOfStock: availableStock <= 0,
      };
    });

    if (isLowStockFilter) {
      formattedAll = formattedAll.filter((v) => v.availableStock <= lowStockThreshold);
    }

    formattedAll.sort((a, b) => a.availableStock - b.availableStock || a.id - b.id);

    const total = formattedAll.length;
    const formattedVariants = formattedAll.slice(skip, skip + limitNum);

    return {
      variants: formattedVariants,
      metrics: {
        totalVariants: allMatchingVariants.length,
        totalLowStock: lowStockSummary.count,
        threshold: lowStockSummary.threshold,
      },
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  } catch (err) {
    // In-memory fallback
    let list = [...fallbackVariants];

    if (productId) {
      const pId = parseInt(productId, 10);
      list = list.filter((v) => v.productId === pId);
    }

    if (size) {
      list = list.filter((v) => v.size?.toLowerCase() === size.toLowerCase());
    }

    if (color) {
      list = list.filter((v) => v.color?.toLowerCase() === color.toLowerCase());
    }

    if (lowStockOnly === true || lowStockOnly === 'true') {
      list = list.filter((v) => v.stock <= lowStockThreshold);
    }

    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (v) =>
          v.sku?.toLowerCase().includes(q) ||
          v.size?.toLowerCase().includes(q) ||
          v.color?.toLowerCase().includes(q) ||
          v.productName?.toLowerCase().includes(q)
      );
    }

    // Sort: lowest stock first
    list.sort((a, b) => a.stock - b.stock);

    const total = list.length;
    const totalLowStock = fallbackVariants.filter((v) => v.stock <= lowStockThreshold).length;
    const paginated = list.slice(skip, skip + limitNum);

    return {
      variants: paginated.map((v) => ({
        ...v,
        isLowStock: v.stock <= lowStockThreshold,
        isOutOfStock: v.stock <= 0,
      })),
      metrics: {
        totalVariants: fallbackVariants.length,
        totalLowStock,
        threshold: lowStockThreshold,
      },
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  }
};

/**
 * ── 2. Adjust Stock Atomically with Audit Logging ──────────────────────
 */
export const adjustStock = async (
  { variantId, changedQuantity, reason },
  adminUser
) => {
  const vId = parseInt(variantId, 10);
  const changeQty = parseInt(changedQuantity, 10);

  if (isNaN(vId)) {
    const err = new Error('Valid variant ID is required');
    err.statusCode = 400;
    throw err;
  }

  if (isNaN(changeQty) || changeQty === 0) {
    const err = new Error('Stock adjustment quantity must be a non-zero integer (positive to add, negative to reduce)');
    err.statusCode = 400;
    throw err;
  }

  if (!reason || reason.trim().length < 3) {
    const err = new Error('A valid reason for the stock adjustment is required (at least 3 characters)');
    err.statusCode = 400;
    throw err;
  }

  try {
    // Atomic Prisma transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Fetch current variant with lock
      const currentVariant = await tx.productVariant.findUnique({
        where: { id: vId },
        include: { product: true },
      });

      if (!currentVariant) {
        const err = new Error(`Product variant with ID ${vId} not found`);
        err.statusCode = 404;
        throw err;
      }

      const previousStock = currentVariant.stock;
      const newStock = previousStock + changeQty;

      if (newStock < 0) {
        const err = new Error(
          `Insufficient stock to reduce. Current stock is ${previousStock}, attempted reduction by ${Math.abs(changeQty)} would result in negative inventory (${newStock}).`
        );
        err.statusCode = 400;
        throw err;
      }

      // 2. Update stock
      const updatedVariant = await tx.productVariant.update({
        where: { id: vId },
        data: { stock: newStock },
      });

      // 3. Create Audit Record
      const adjustment = await tx.inventoryAdjustment.create({
        data: {
          variantId: vId,
          previousStock,
          changedQuantity: changeQty,
          newStock,
          reason: reason.trim(),
          adminId: adminUser?.id || null,
        },
        include: {
          admin: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      return {
        variant: updatedVariant,
        adjustment,
      };
    });

    return result;
  } catch (err) {
    if (err.statusCode) throw err;

    // Fallback simulation
    const variant = fallbackVariants.find((v) => v.id === vId);
    if (!variant) {
      const err404 = new Error(`Product variant with ID ${vId} not found`);
      err404.statusCode = 404;
      throw err404;
    }

    const previousStock = variant.stock;
    const newStock = previousStock + changeQty;

    if (newStock < 0) {
      const errOversell = new Error(
        `Insufficient stock to reduce. Current stock is ${previousStock}, reduction of ${Math.abs(changeQty)} rejected.`
      );
      errOversell.statusCode = 400;
      throw errOversell;
    }

    variant.stock = newStock;

    const adjustmentRecord = {
      id: fallbackAdjustments.length + 1,
      variantId: vId,
      previousStock,
      changedQuantity: changeQty,
      newStock,
      reason: reason.trim(),
      adminId: adminUser?.id || 1,
      admin: {
        id: adminUser?.id || 1,
        name: adminUser?.name || 'Admin',
        email: adminUser?.email || 'admin@gmail.com',
      },
      createdAt: new Date().toISOString(),
    };

    fallbackAdjustments.unshift(adjustmentRecord);

    return {
      variant,
      adjustment: adjustmentRecord,
    };
  }
};

/**
 * ── 3. Get Inventory Adjustment History ────────────────────────────────
 */
export const getAdjustmentHistory = async ({
  variantId,
  page = 1,
  limit = 20,
} = {}) => {
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  try {
    const where = {};
    if (variantId) {
      where.variantId = parseInt(variantId, 10);
    }

    const [history, total] = await Promise.all([
      prisma.inventoryAdjustment.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          admin: { select: { id: true, name: true, email: true } },
          variant: {
            include: {
              product: { select: { id: true, name: true, slug: true } },
            },
          },
        },
      }),
      prisma.inventoryAdjustment.count({ where }),
    ]);

    return {
      history: history.map((h) => ({
        id: h.id,
        variantId: h.variantId,
        productName: h.variant?.product?.name,
        sku: h.variant?.sku,
        size: h.variant?.size,
        color: h.variant?.color,
        previousStock: h.previousStock,
        changedQuantity: h.changedQuantity,
        newStock: h.newStock,
        reason: h.reason,
        adminName: h.admin?.name || 'System / Admin',
        adminEmail: h.admin?.email,
        createdAt: h.createdAt,
      })),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  } catch (err) {
    let list = [...fallbackAdjustments];
    if (variantId) {
      const vId = parseInt(variantId, 10);
      list = list.filter((h) => h.variantId === vId);
    }

    return {
      history: list.slice(skip, skip + limitNum),
      pagination: {
        total: list.length,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(list.length / limitNum) || 1,
      },
    };
  }
};
