// backend/src/services/wishlist.service.js
import prisma from '../config/prismaClient.js';

export const getUserWishlist = async (userId, includeWholesale = false) => {
  const items = await prisma.wishlistItem.findMany({
    where: { userId: Number(userId) },
    orderBy: { createdAt: 'desc' },
    include: {
      product: {
        include: {
          category: { select: { id: true, name: true, slug: true } },
          images: { orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }] },
          variants: { orderBy: { id: 'asc' } },
        },
      },
    },
  });

  return items
    .filter((i) => i.product && i.product.isActive)
    .map((i) => {
      const p = i.product;
      const sanitized = {
        id: p.id,
        name: p.name,
        slug: p.slug,
        description: p.description,
        categoryId: p.categoryId,
        category: p.category,
        retailPrice: p.retailPrice,
        basePrice: p.basePrice,
        retailDiscountPct: p.retailDiscountPct,
        images: p.images,
        variants: p.variants,
        addedAt: i.createdAt,
      };
      if (includeWholesale) {
        sanitized.wholesalePrice = p.wholesalePrice;
        sanitized.wholesaleDiscountPct = p.wholesaleDiscountPct;
        sanitized.moq = p.moq;
      }
      return sanitized;
    });
};

export const addToWishlist = async (userId, productId) => {
  const pid = Number(productId);
  const product = await prisma.product.findUnique({ where: { id: pid }, select: { id: true, isActive: true } });
  if (!product || !product.isActive) {
    const err = new Error('Product not found');
    err.statusCode = 404;
    throw err;
  }

  return prisma.wishlistItem.upsert({
    where: { userId_productId: { userId: Number(userId), productId: pid } },
    create: { userId: Number(userId), productId: pid },
    update: {},
  });
};

export const mergeWishlist = async (userId, productIds = []) => {
  const ids = [...new Set((productIds || []).map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0))];
  for (const pid of ids) {
    try {
      await addToWishlist(userId, pid);
    } catch {
      // Skip invalid/inactive products
    }
  }
  return getUserWishlist(userId, false);
};

export const removeFromWishlist = async (userId, productId) => {
  await prisma.wishlistItem.deleteMany({
    where: { userId: Number(userId), productId: Number(productId) },
  });
  return { removed: true, productId: Number(productId) };
};
