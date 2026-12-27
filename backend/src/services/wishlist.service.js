// backend/src/services/wishlist.service.js
import prisma from '../config/prismaClient.js';

const formatWishlistProduct = (p, addedAt, includeWholesale = false) => {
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
    addedAt,
  };
  if (includeWholesale) {
    sanitized.wholesalePrice = p.wholesalePrice;
    sanitized.wholesaleDiscountPct = p.wholesaleDiscountPct;
    sanitized.moq = p.moq;
  }
  return sanitized;
};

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
    .map((i) => formatWishlistProduct(i.product, i.createdAt, includeWholesale));
};

export const addToWishlist = async (userId, productId, includeWholesale = false) => {
  const pid = Number(productId);
  const uid = Number(userId);
  const product = await prisma.product.findUnique({
    where: { id: pid },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      images: { orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }] },
      variants: { orderBy: { id: 'asc' } },
    },
  });
  if (!product || !product.isActive) {
    const err = new Error('Product not found');
    err.statusCode = 404;
    throw err;
  }

  const record = await prisma.wishlistItem.upsert({
    where: { userId_productId: { userId: uid, productId: pid } },
    create: { userId: uid, productId: pid },
    update: {},
  });

  return formatWishlistProduct(product, record.createdAt, includeWholesale);
};

export const mergeWishlist = async (userId, productIds = [], includeWholesale = false) => {
  const uid = Number(userId);
  const ids = [...new Set((productIds || []).map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0))];
  if (ids.length > 0) {
    const validProducts = await prisma.product.findMany({
      where: { id: { in: ids }, isActive: true },
      select: { id: true },
    });
    if (validProducts.length > 0) {
      await prisma.wishlistItem.createMany({
        data: validProducts.map((p) => ({ userId: uid, productId: p.id })),
        skipDuplicates: true,
      });
    }
  }
  return getUserWishlist(uid, includeWholesale);
};

export const removeFromWishlist = async (userId, productId) => {
  await prisma.wishlistItem.deleteMany({
    where: { userId: Number(userId), productId: Number(productId) },
  });
  return { removed: true, productId: Number(productId) };
};
