// backend/src/services/review.service.js
import prisma from '../config/prismaClient.js';

const QUALIFYING_ORDER_STATUSES = ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];

export const getProductReviews = async (productId, query = {}) => {
  const pid = Number(productId);
  if (!pid) {
    const err = new Error('Invalid product ID');
    err.statusCode = 400;
    throw err;
  }

  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 10));
  const ratingFilter = query.rating ? parseInt(query.rating, 10) : null;
  const verifiedOnly = query.verifiedOnly === 'true' || query.verifiedOnly === true;
  const sort = query.sort || 'recent';

  const baseWhere = { productId: pid, status: 'APPROVED' };

  // Aggregate rating stats across ALL approved reviews for this product
  const allApproved = await prisma.review.findMany({
    where: baseWhere,
    select: { rating: true },
  });

  const totalReviews = allApproved.length;
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;
  for (const r of allApproved) {
    if (distribution[r.rating] !== undefined) distribution[r.rating] += 1;
    sum += r.rating;
  }
  const averageRating = totalReviews > 0 ? Number((sum / totalReviews).toFixed(1)) : 0;

  const where = {
    ...baseWhere,
    ...(ratingFilter >= 1 && ratingFilter <= 5 ? { rating: ratingFilter } : {}),
    ...(verifiedOnly ? { isVerifiedPurchase: true } : {}),
  };

  let orderBy = [{ createdAt: 'desc' }];
  if (sort === 'highest') orderBy = [{ rating: 'desc' }, { createdAt: 'desc' }];
  else if (sort === 'lowest') orderBy = [{ rating: 'asc' }, { createdAt: 'desc' }];
  else if (sort === 'verified') orderBy = [{ isVerifiedPurchase: 'desc' }, { createdAt: 'desc' }];
  else if (sort === 'helpful') orderBy = [{ helpfulCount: 'desc' }, { createdAt: 'desc' }];

  const [reviews, filteredCount] = await Promise.all([
    prisma.review.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        user: { select: { id: true, name: true } },
      },
    }),
    prisma.review.count({ where }),
  ]);

  return {
    summary: {
      averageRating,
      totalReviews,
      distribution,
    },
    reviews: reviews.map((r) => ({
      id: r.id,
      productId: r.productId,
      userId: r.userId,
      authorName: r.user?.name || 'Customer',
      rating: r.rating,
      title: r.title,
      comment: r.comment,
      images: r.images || [],
      isVerifiedPurchase: r.isVerifiedPurchase,
      helpfulCount: r.helpfulCount,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    })),
    pagination: {
      page,
      limit,
      total: filteredCount,
      totalPages: Math.max(1, Math.ceil(filteredCount / limit)),
    },
  };
};

export const createReview = async (userId, payload) => {
  const productId = Number(payload.productId);
  const rating = parseInt(payload.rating, 10);
  const comment = String(payload.comment || '').trim();
  const title = payload.title ? String(payload.title).trim().slice(0, 120) : null;
  const images = Array.isArray(payload.images)
    ? payload.images.filter((u) => typeof u === 'string' && u.trim()).slice(0, 3)
    : [];

  if (!productId || Number.isNaN(rating) || rating < 1 || rating > 5) {
    const err = new Error('Valid productId and rating (1-5) are required.');
    err.statusCode = 400;
    throw err;
  }
  if (comment.length < 5 || comment.length > 2000) {
    const err = new Error('Review comment must be between 5 and 2000 characters.');
    err.statusCode = 400;
    throw err;
  }

  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
  if (!product) {
    const err = new Error('Product not found.');
    err.statusCode = 404;
    throw err;
  }

  const existing = await prisma.review.findUnique({
    where: { userId_productId: { userId: Number(userId), productId } },
  });
  if (existing) {
    const err = new Error('You have already reviewed this product. You can edit your existing review instead.');
    err.statusCode = 409;
    throw err;
  }

  // Server-side Verified Purchase check (never trust client flags)
  const qualifyingOrder = await prisma.order.findFirst({
    where: {
      userId: Number(userId),
      OR: [
        { status: { in: QUALIFYING_ORDER_STATUSES } },
        { deliveryStatus: 'DELIVERED' },
      ],
      items: { some: { productId } },
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });

  const review = await prisma.review.create({
    data: {
      productId,
      userId: Number(userId),
      orderId: qualifyingOrder ? qualifyingOrder.id : null,
      rating,
      title,
      comment,
      images,
      isVerifiedPurchase: Boolean(qualifyingOrder),
      status: 'APPROVED',
    },
    include: { user: { select: { id: true, name: true } } },
  });

  return {
    ...review,
    authorName: review.user?.name || 'Customer',
  };
};

export const updateReview = async (reviewId, userId, payload) => {
  const id = Number(reviewId);
  const existing = await prisma.review.findUnique({ where: { id } });
  if (!existing) {
    const err = new Error('Review not found.');
    err.statusCode = 404;
    throw err;
  }
  if (existing.userId !== Number(userId)) {
    const err = new Error('You can only edit your own reviews.');
    err.statusCode = 403;
    throw err;
  }

  const data = {};
  if (payload.rating !== undefined) {
    const r = parseInt(payload.rating, 10);
    if (Number.isNaN(r) || r < 1 || r > 5) {
      const err = new Error('Rating must be between 1 and 5.');
      err.statusCode = 400;
      throw err;
    }
    data.rating = r;
  }
  if (payload.title !== undefined) {
    data.title = payload.title ? String(payload.title).trim().slice(0, 120) : null;
  }
  if (payload.comment !== undefined) {
    const c = String(payload.comment || '').trim();
    if (c.length < 5 || c.length > 2000) {
      const err = new Error('Review comment must be between 5 and 2000 characters.');
      err.statusCode = 400;
      throw err;
    }
    data.comment = c;
  }
  if (Array.isArray(payload.images)) {
    data.images = payload.images.filter((u) => typeof u === 'string' && u.trim()).slice(0, 3);
  }

  return prisma.review.update({
    where: { id },
    data,
    include: { user: { select: { id: true, name: true } } },
  });
};

export const deleteReview = async (reviewId, userId, isAdmin = false) => {
  const id = Number(reviewId);
  const existing = await prisma.review.findUnique({ where: { id } });
  if (!existing) {
    const err = new Error('Review not found.');
    err.statusCode = 404;
    throw err;
  }
  if (!isAdmin && existing.userId !== Number(userId)) {
    const err = new Error('You can only delete your own reviews.');
    err.statusCode = 403;
    throw err;
  }
  await prisma.review.delete({ where: { id } });
  return { deleted: true, id };
};

export const markReviewHelpful = async (reviewId) => {
  const id = Number(reviewId);
  return prisma.review.update({
    where: { id },
    data: { helpfulCount: { increment: 1 } },
    select: { id: true, helpfulCount: true },
  });
};

export const getMyReviews = async (userId) => {
  return prisma.review.findMany({
    where: { userId: Number(userId) },
    orderBy: { createdAt: 'desc' },
    include: {
      product: { select: { id: true, name: true, slug: true } },
    },
  });
};

export const adminListReviews = async (query = {}) => {
  const status = query.status && query.status !== 'ALL' ? query.status : undefined;
  return prisma.review.findMany({
    where: { ...(status ? { status } : {}) },
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      user: { select: { id: true, name: true, email: true } },
      product: { select: { id: true, name: true, slug: true } },
    },
  });
};

export const adminModerateReview = async (reviewId, { status, adminNote }) => {
  const id = Number(reviewId);
  if (!['APPROVED', 'HIDDEN', 'REJECTED'].includes(status)) {
    const err = new Error('Invalid review moderation status.');
    err.statusCode = 400;
    throw err;
  }
  return prisma.review.update({
    where: { id },
    data: {
      status,
      ...(adminNote !== undefined ? { adminNote: String(adminNote || '').trim() || null } : {}),
    },
  });
};
