// backend/src/services/category.service.js
// Business logic for product categories: customer listing and admin CRUD with safe deletion.

import prisma from '../config/prismaClient.js';
import {
  assertAtLeastOneStorefront,
  getCategoryVisibilityWhere,
  parseCategoryVisibility,
} from '../utils/categoryVisibility.js';

// Fallback seed categories if DB is offline during local development or unit testing
export const DEFAULT_CATEGORIES = [
  { id: 1, name: "Men's Shirts", slug: 'mens-shirts', sortOrder: 1, productCount: 4, isActive: true, showOnRetail: true, showOnWholesale: true },
  { id: 2, name: "Men's Pants", slug: 'mens-pants', sortOrder: 2, productCount: 3, isActive: true, showOnRetail: true, showOnWholesale: true },
  { id: 3, name: "Women's Tops", slug: 'womens-tops', sortOrder: 3, productCount: 4, isActive: true, showOnRetail: true, showOnWholesale: true },
  { id: 4, name: "Women's Dresses", slug: 'womens-dresses', sortOrder: 4, productCount: 3, isActive: true, showOnRetail: true, showOnWholesale: true },
  { id: 5, name: "Kids' Wear", slug: 'kids-wear', sortOrder: 5, productCount: 2, isActive: true, showOnRetail: true, showOnWholesale: true },
  { id: 6, name: 'Winter Collection', slug: 'winter-collection', sortOrder: 6, productCount: 3, isActive: true, showOnRetail: true, showOnWholesale: true },
  { id: 7, name: 'Summer Collection', slug: 'summer-collection', sortOrder: 7, productCount: 4, isActive: true, showOnRetail: true, showOnWholesale: true },
  { id: 8, name: 'Sportswear', slug: 'sportswear', sortOrder: 8, productCount: 2, isActive: true, showOnRetail: true, showOnWholesale: true },
];

let fallbackCategoriesList = [...DEFAULT_CATEGORIES];

const slugify = (text) =>
  text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-');

const formatCategoryDisplayName = (name = '') => {
  const trimmed = String(name || '').trim();
  if (!trimmed) return trimmed;
  // Capitalize first letter of each word only if the entire string is lowercase
  if (trimmed === trimmed.toLowerCase()) {
    return trimmed.replace(/\b([a-z])/g, (m) => m.toUpperCase());
  }
  return trimmed;
};

/**
 * Get all active categories with product count (Public Storefront)
 * Hides categories with 0 active retail-visible products without deleting/disabling them.
 */
export const getAllCategories = async () => {
  try {
    const categories = await prisma.category.findMany({
      where: getCategoryVisibilityWhere('RETAIL'),
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        slug: true,
        heading: true,
        subtitle: true,
        description: true,
        imageUrl: true,
        bannerUrl: true,
        mobileBannerUrl: true,
        bannerAlt: true,
        showBanner: true,
        showDescription: true,
        isFeatured: true,
        showInNav: true,
        showOnRetail: true,
        showOnWholesale: true,
        seoTitle: true,
        seoDescription: true,
        seoKeywords: true,
        sortOrder: true,
        _count: {
          select: { products: { where: { isActive: true, showOnRetail: true } } },
        },
      },
    });

    return categories
      .map((cat) => ({
        id: cat.id,
        name: formatCategoryDisplayName(cat.name),
        slug: cat.slug,
        heading: cat.heading,
        subtitle: cat.subtitle,
        description: cat.description,
        imageUrl: cat.imageUrl,
        bannerUrl: cat.bannerUrl,
        mobileBannerUrl: cat.mobileBannerUrl,
        bannerAlt: cat.bannerAlt,
        showBanner: cat.showBanner,
        showDescription: cat.showDescription,
        isFeatured: cat.isFeatured,
        showInNav: cat.showInNav,
        showOnRetail: cat.showOnRetail,
        showOnWholesale: cat.showOnWholesale,
        seoTitle: cat.seoTitle,
        seoDescription: cat.seoDescription,
        seoKeywords: cat.seoKeywords,
        sortOrder: cat.sortOrder,
        productCount: cat._count?.products || 0,
      }))
      .filter((cat) => cat.productCount > 0);
  } catch (error) {
    return fallbackCategoriesList.filter((c) => c.isActive !== false && c.showOnRetail !== false);
  }
};

const SLUG_ALIASES = {
  winter: ['winter-collection', 'sweaters-jackets'],
  summer: ['summer-collection'],
  newborn: ['newborn-clothing', 'newborn-essentials'],
  'baby-shoes': ['shoes'],
};

/**
 * Public: Get single active category by slug for dynamic category landing pages
 */
export const getCategoryBySlug = async (slug) => {
  const cleanSlug = String(slug || '').trim().toLowerCase();
  if (!cleanSlug) {
    const err = new Error('Category slug is required');
    err.statusCode = 400;
    throw err;
  }

  const candidateSlugs = [cleanSlug, ...(SLUG_ALIASES[cleanSlug] || [])];

  let cat = null;
  for (const candidate of candidateSlugs) {
    const found = await prisma.category.findUnique({
      where: { slug: candidate },
      include: {
        _count: { select: { products: { where: { isActive: true, showOnRetail: true } } } },
        parent: { select: { id: true, name: true, slug: true } },
        children: {
          where: { isActive: true, showOnRetail: true },
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            name: true,
            slug: true,
            imageUrl: true,
            showOnRetail: true,
            showOnWholesale: true,
            _count: { select: { products: { where: { isActive: true, showOnRetail: true } } } },
          },
        },
      },
    });
    if (found && found.isActive && found.showOnRetail) {
      cat = found;
      break;
    }
  }

  if (!cat || !cat.isActive || !cat.showOnRetail) {
    const err = new Error('Category not found or currently unavailable');
    err.statusCode = 404;
    throw err;
  }

  return {
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    heading: cat.heading,
    subtitle: cat.subtitle,
    description: cat.description,
    imageUrl: cat.imageUrl,
    bannerUrl: cat.bannerUrl,
    mobileBannerUrl: cat.mobileBannerUrl,
    bannerAlt: cat.bannerAlt,
    showBanner: cat.showBanner,
    showDescription: cat.showDescription,
    isFeatured: cat.isFeatured,
    showInNav: cat.showInNav,
    showOnRetail: cat.showOnRetail,
    showOnWholesale: cat.showOnWholesale,
    seoTitle: cat.seoTitle,
    seoDescription: cat.seoDescription,
    seoKeywords: cat.seoKeywords,
    sortOrder: cat.sortOrder,
    parent: cat.parent,
    children: (cat.children || []).map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      imageUrl: c.imageUrl,
      showOnRetail: c.showOnRetail,
      showOnWholesale: c.showOnWholesale,
      productCount: c._count?.products || 0,
    })),
    productCount: cat._count?.products || 0,
  };
};

/**
 * Admin: Get all categories with pagination, search, and active/inactive status
 */
export const getAdminCategories = async ({ search, page = 1, limit = 50 } = {}) => {
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  try {
    const where = {};
    if (search && search.trim()) {
      where.name = { contains: search.trim(), mode: 'insensitive' };
    }

    const [categories, total] = await Promise.all([
      prisma.category.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        include: {
          _count: { select: { products: true } },
        },
      }),
      prisma.category.count({ where }),
    ]);

    return {
      categories: categories.map((cat) => ({
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        heading: cat.heading,
        subtitle: cat.subtitle,
        description: cat.description,
        imageUrl: cat.imageUrl,
        bannerUrl: cat.bannerUrl,
        mobileBannerUrl: cat.mobileBannerUrl,
        bannerAlt: cat.bannerAlt,
        showBanner: cat.showBanner,
        showDescription: cat.showDescription,
        isFeatured: cat.isFeatured,
        showInNav: cat.showInNav,
        showOnRetail: cat.showOnRetail,
        showOnWholesale: cat.showOnWholesale,
        seoTitle: cat.seoTitle,
        seoDescription: cat.seoDescription,
        seoKeywords: cat.seoKeywords,
        sortOrder: cat.sortOrder,
        isActive: cat.isActive,
        productCount: cat._count?.products || 0,
        createdAt: cat.createdAt,
      })),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  } catch (err) {
    let list = [...fallbackCategoriesList];
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((c) => c.name.toLowerCase().includes(q));
    }
    const total = list.length;
    return {
      categories: list.slice(skip, skip + limitNum),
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
 * Admin: Create a new category
 */
export const createCategory = async (data) => {
  const {
    name,
    heading,
    subtitle,
    description,
    imageUrl,
    bannerUrl,
    mobileBannerUrl,
    bannerAlt,
    showBanner,
    showDescription,
    isFeatured,
    showInNav,
    showOnRetail,
    showOnWholesale,
    seoTitle,
    seoDescription,
    seoKeywords,
    sortOrder,
    isActive,
  } = data;
  if (!name || !name.trim()) {
    const err = new Error('Category name is required');
    err.statusCode = 400;
    throw err;
  }

  const slug = data.slug ? slugify(data.slug) : slugify(name);
  const parsedShowOnRetail = parseCategoryVisibility(showOnRetail, 'showOnRetail', true);
  const parsedShowOnWholesale = parseCategoryVisibility(showOnWholesale, 'showOnWholesale', true);
  assertAtLeastOneStorefront(parsedShowOnRetail, parsedShowOnWholesale, 'category');

  try {
    const existing = await prisma.category.findFirst({
      where: {
        OR: [{ name: { equals: name.trim(), mode: 'insensitive' } }, { slug }],
      },
    });

    if (existing) {
      const err = new Error('A category with this name or slug already exists');
      err.statusCode = 409;
      throw err;
    }

    const category = await prisma.category.create({
      data: {
        name: name.trim(),
        slug,
        heading: heading?.trim() || null,
        subtitle: subtitle?.trim() || null,
        description: description || null,
        imageUrl: imageUrl || null,
        bannerUrl: bannerUrl || null,
        mobileBannerUrl: mobileBannerUrl || null,
        bannerAlt: bannerAlt?.trim() || null,
        showBanner: showBanner !== undefined ? Boolean(showBanner) : true,
        showDescription: showDescription !== undefined ? Boolean(showDescription) : true,
        isFeatured: isFeatured !== undefined ? Boolean(isFeatured) : false,
        showInNav: showInNav !== undefined ? Boolean(showInNav) : true,
        showOnRetail: parsedShowOnRetail,
        showOnWholesale: parsedShowOnWholesale,
        seoTitle: seoTitle?.trim() || null,
        seoDescription: seoDescription?.trim() || null,
        seoKeywords: seoKeywords?.trim() || null,
        sortOrder: sortOrder ? parseInt(sortOrder, 10) : 0,
        isActive: isActive !== undefined ? Boolean(isActive) : true,
      },
    });

    return category;
  } catch (err) {
    if (err.statusCode) throw err;
    if (err.code === 'P2002') {
      const dupErr = new Error('A category with this name or slug already exists');
      dupErr.statusCode = 409;
      throw dupErr;
    }
    throw err;
  }
};

/**
 * Admin: Update category
 */
export const updateCategory = async (id, data) => {
  const categoryId = parseInt(id, 10);
  if (isNaN(categoryId)) {
    const err = new Error('Invalid category ID');
    err.statusCode = 400;
    throw err;
  }

  try {
    const existing = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!existing) {
      const err404 = new Error('Category not found');
      err404.statusCode = 404;
      throw err404;
    }

    const updateData = {};
    if (data.name !== undefined) updateData.name = data.name.trim();
    if (data.slug !== undefined && data.slug.trim()) {
      updateData.slug = slugify(data.slug);
    } else if (data.name !== undefined && data.slug === undefined) {
      updateData.slug = slugify(data.name);
    }
    if (data.heading !== undefined) updateData.heading = data.heading?.trim() || null;
    if (data.subtitle !== undefined) updateData.subtitle = data.subtitle?.trim() || null;
    if (data.description !== undefined) updateData.description = data.description || null;
    if (data.imageUrl !== undefined) updateData.imageUrl = data.imageUrl || null;
    if (data.bannerUrl !== undefined) updateData.bannerUrl = data.bannerUrl || null;
    if (data.mobileBannerUrl !== undefined) updateData.mobileBannerUrl = data.mobileBannerUrl || null;
    if (data.bannerAlt !== undefined) updateData.bannerAlt = data.bannerAlt?.trim() || null;
    if (data.showBanner !== undefined) updateData.showBanner = Boolean(data.showBanner);
    if (data.showDescription !== undefined) updateData.showDescription = Boolean(data.showDescription);
    if (data.isFeatured !== undefined) updateData.isFeatured = Boolean(data.isFeatured);
    if (data.showInNav !== undefined) updateData.showInNav = Boolean(data.showInNav);

    const nextShowOnRetail =
      data.showOnRetail !== undefined
        ? parseCategoryVisibility(data.showOnRetail, 'showOnRetail')
        : existing.showOnRetail;
    const nextShowOnWholesale =
      data.showOnWholesale !== undefined
        ? parseCategoryVisibility(data.showOnWholesale, 'showOnWholesale')
        : existing.showOnWholesale;

    if (data.showOnRetail !== undefined || data.showOnWholesale !== undefined) {
      assertAtLeastOneStorefront(nextShowOnRetail, nextShowOnWholesale, 'category');
      updateData.showOnRetail = nextShowOnRetail;
      updateData.showOnWholesale = nextShowOnWholesale;
    }

    if (data.seoTitle !== undefined) updateData.seoTitle = data.seoTitle?.trim() || null;
    if (data.seoDescription !== undefined) updateData.seoDescription = data.seoDescription?.trim() || null;
    if (data.seoKeywords !== undefined) updateData.seoKeywords = data.seoKeywords?.trim() || null;
    if (data.sortOrder !== undefined) updateData.sortOrder = parseInt(data.sortOrder, 10) || 0;
    if (data.isActive !== undefined) updateData.isActive = Boolean(data.isActive);

    const updated = await prisma.category.update({
      where: { id: categoryId },
      data: updateData,
    });
    return updated;
  } catch (err) {
    if (err.statusCode) throw err;
    if (err.code === 'P2002') {
      const conflictErr = new Error('A category with this name or slug already exists');
      conflictErr.statusCode = 409;
      throw conflictErr;
    }
    if (err.code === 'P2025') {
      const err404 = new Error('Category not found');
      err404.statusCode = 404;
      throw err404;
    }
    throw err;
  }
};

/**
 * Admin: Delete category with SAFE DELETION CHECK.
 * Prevents unsafe deletion of categories associated with products.
 */
export const deleteCategory = async (id, options = {}) => {
  const categoryId = parseInt(id, 10);
  if (isNaN(categoryId)) {
    const err = new Error('Invalid category ID');
    err.statusCode = 400;
    throw err;
  }

  const rawTarget = options?.reassignToCategoryId;
  const hasTarget = rawTarget !== undefined && rawTarget !== null && String(rawTarget).trim() !== '';
  const targetCategoryId = hasTarget ? parseInt(rawTarget, 10) : null;

  if (hasTarget && (isNaN(targetCategoryId) || targetCategoryId <= 0)) {
    const err = new Error('Invalid target category ID for product reassignment.');
    err.statusCode = 400;
    throw err;
  }

  if (targetCategoryId !== null && targetCategoryId === categoryId) {
    const err = new Error('Cannot reassign products to the same category being deleted.');
    err.statusCode = 400;
    throw err;
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const category = await tx.category.findUnique({
        where: { id: categoryId },
        include: {
          _count: { select: { products: true } },
        },
      });

      if (!category) {
        const err = new Error('Category not found');
        err.statusCode = 404;
        throw err;
      }

      const productCount = category._count.products;
      let reassignedCount = 0;

      if (productCount > 0) {
        if (!targetCategoryId) {
          const err = new Error(
            `Cannot delete category "${category.name}" because it is currently assigned to ${productCount} product(s). Please reassign these products to another category first.`
          );
          err.statusCode = 400;
          throw err;
        }

        const targetCategory = await tx.category.findUnique({
          where: { id: targetCategoryId },
        });
        if (!targetCategory) {
          const err = new Error('The selected target category for reassignment does not exist.');
          err.statusCode = 404;
          throw err;
        }

        const updatedProducts = await tx.product.updateMany({
          where: { categoryId },
          data: { categoryId: targetCategoryId },
        });
        reassignedCount = updatedProducts.count;
      }

      // Detach child categories safely (also handled by ON DELETE SET NULL)
      await tx.category.updateMany({
        where: { parentId: categoryId },
        data: { parentId: null },
      });

      await tx.category.delete({ where: { id: categoryId } });

      return {
        success: true,
        reassignedCount,
        message:
          reassignedCount > 0
            ? `Moved ${reassignedCount} product(s) and deleted category "${category.name}" successfully.`
            : `Category "${category.name}" deleted successfully.`,
      };
    });
  } catch (err) {
    if (err.statusCode) throw err;
    if (err.code === 'P2025') {
      const err404 = new Error('Category not found');
      err404.statusCode = 404;
      throw err404;
    }
    if (err.code === 'P2003') {
      const fkErr = new Error(
        'Cannot delete this category because it is still referenced by existing products or records.'
      );
      fkErr.statusCode = 409;
      throw fkErr;
    }
    throw err;
  }
};
