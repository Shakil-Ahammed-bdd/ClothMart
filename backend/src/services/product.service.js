// backend/src/services/product.service.js
// Retail Product business logic.
// CRITICAL SECURITY RULE:
// Retail queries MUST NEVER select or expose `wholesalePrice`.

import prisma from '../config/prismaClient.js';
import { getActiveReservedByVariantIds } from './reservation.service.js';
import {
  assertAtLeastOneStorefront,
  getProductVisibilityWhere,
  parseCategoryVisibility,
} from '../utils/categoryVisibility.js';
import { parsePreOrderFields, serializePreOrderFields } from '../utils/preOrder.js';

// Rich Bangladesh clothing catalogue for initial development & fallback
export const SAMPLE_RETAIL_PRODUCTS = [
  {
    id: 1,
    name: 'Premium Oxford Cotton Casual Shirt',
    slug: 'premium-oxford-cotton-casual-shirt',
    description: '100% combed cotton, breathable fabric tailored for comfort and elegance in Bangladesh tropical climate.',
    categoryId: 1,
    category: { id: 1, name: "Men's Shirts", slug: 'mens-shirts' },
    retailPrice: 1650,
    moq: 1,
    isActive: true,
    createdAt: new Date('2026-01-10T08:00:00Z'),
    images: [
      { id: 1, url: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=600&auto=format&fit=crop&q=80', isPrimary: true },
      { id: 2, url: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=600&auto=format&fit=crop&q=80', isPrimary: false },
    ],
    variants: [
      { id: 101, size: 'M', color: 'White', stock: 15, sku: 'OXF-WHT-M' },
      { id: 102, size: 'L', color: 'White', stock: 12, sku: 'OXF-WHT-L' },
      { id: 103, size: 'XL', color: 'White', stock: 8, sku: 'OXF-WHT-XL' },
      { id: 104, size: 'M', color: 'Sky Blue', stock: 10, sku: 'OXF-BLU-M' },
      { id: 105, size: 'L', color: 'Sky Blue', stock: 14, sku: 'OXF-BLU-L' },
    ],
  },
  {
    id: 2,
    name: 'Slim-Fit Stretch Denim Jeans',
    slug: 'slim-fit-stretch-denim-jeans',
    description: 'Durable 12oz denim with 2% elastane for comfortable movement. Stone-washed finish with reinforced stitching.',
    categoryId: 2,
    category: { id: 2, name: "Men's Pants", slug: 'mens-pants' },
    retailPrice: 2200,
    moq: 1,
    isActive: true,
    createdAt: new Date('2026-01-15T08:00:00Z'),
    images: [
      { id: 3, url: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=600&auto=format&fit=crop&q=80', isPrimary: true },
      { id: 4, url: 'https://images.unsplash.com/photo-1582418702059-97ebafb35d09?w=600&auto=format&fit=crop&q=80', isPrimary: false },
    ],
    variants: [
      { id: 201, size: '30', color: 'Dark Indigo', stock: 10, sku: 'JNS-IND-30' },
      { id: 202, size: '32', color: 'Dark Indigo', stock: 18, sku: 'JNS-IND-32' },
      { id: 203, size: '34', color: 'Dark Indigo', stock: 14, sku: 'JNS-IND-34' },
      { id: 204, size: '32', color: 'Faded Black', stock: 8, sku: 'JNS-BLK-32' },
      { id: 205, size: '34', color: 'Faded Black', stock: 6, sku: 'JNS-BLK-34' },
    ],
  },
  {
    id: 3,
    name: 'Floral Embroidered Cotton Kurti',
    slug: 'floral-embroidered-cotton-kurti',
    description: 'Traditional yet contemporary women tunic with intricate hand embroidery on neckline and sleeves.',
    categoryId: 3,
    category: { id: 3, name: "Women's Tops", slug: 'womens-tops' },
    retailPrice: 1850,
    moq: 1,
    isActive: true,
    createdAt: new Date('2026-01-20T08:00:00Z'),
    images: [
      { id: 5, url: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=600&auto=format&fit=crop&q=80', isPrimary: true },
      { id: 6, url: 'https://images.unsplash.com/photo-1618244972963-dbee1a7edc95?w=600&auto=format&fit=crop&q=80', isPrimary: false },
    ],
    variants: [
      { id: 301, size: 'S', color: 'Maroon', stock: 7, sku: 'KRT-MRN-S' },
      { id: 302, size: 'M', color: 'Maroon', stock: 11, sku: 'KRT-MRN-M' },
      { id: 303, size: 'L', color: 'Maroon', stock: 9, sku: 'KRT-MRN-L' },
      { id: 304, size: 'M', color: 'Emerald Green', stock: 6, sku: 'KRT-GRN-M' },
      { id: 305, size: 'L', color: 'Emerald Green', stock: 8, sku: 'KRT-GRN-L' },
    ],
  },
  {
    id: 4,
    name: 'Anarkali Style Festive Three-Piece Set',
    slug: 'anarkali-style-festive-three-piece-set',
    description: 'Festive collection Georgette Anarkali dress paired with silk dupatta and matching churidar pants.',
    categoryId: 4,
    category: { id: 4, name: "Women's Dresses", slug: 'womens-dresses' },
    retailPrice: 4500,
    moq: 1,
    isActive: true,
    createdAt: new Date('2026-02-01T08:00:00Z'),
    images: [
      { id: 7, url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=600&auto=format&fit=crop&q=80', isPrimary: true },
    ],
    variants: [
      { id: 401, size: 'M', color: 'Navy Blue', stock: 5, sku: 'ANK-NVY-M' },
      { id: 402, size: 'L', color: 'Navy Blue', stock: 4, sku: 'ANK-NVY-L' },
      { id: 403, size: 'XL', color: 'Navy Blue', stock: 3, sku: 'ANK-NVY-XL' },
    ],
  },
  {
    id: 5,
    name: 'Classic Pique Cotton Polo T-Shirt',
    slug: 'classic-pique-cotton-polo-t-shirt',
    description: 'Heavyweight pique cotton with rib-knit collar and cuffs. Pre-shrunk fabric ensuring long-lasting shape.',
    categoryId: 1,
    category: { id: 1, name: "Men's Shirts", slug: 'mens-shirts' },
    retailPrice: 950,
    moq: 1,
    isActive: true,
    createdAt: new Date('2026-02-05T08:00:00Z'),
    images: [
      { id: 8, url: 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?w=600&auto=format&fit=crop&q=80', isPrimary: true },
    ],
    variants: [
      { id: 501, size: 'M', color: 'Black', stock: 22, sku: 'POL-BLK-M' },
      { id: 502, size: 'L', color: 'Black', stock: 25, sku: 'POL-BLK-L' },
      { id: 503, size: 'XL', color: 'Black', stock: 18, sku: 'POL-BLK-XL' },
      { id: 504, size: 'M', color: 'White', stock: 15, sku: 'POL-WHT-M' },
      { id: 505, size: 'L', color: 'White', stock: 19, sku: 'POL-WHT-L' },
    ],
  },
  {
    id: 6,
    name: 'Fleece Lined Pullover Winter Hoodie',
    slug: 'fleece-lined-pullover-winter-hoodie',
    description: 'Cozy 340 GSM organic fleece hoodie with kangaroo pocket and double-layer hood. Ideal for winter.',
    categoryId: 6,
    category: { id: 6, name: 'Winter Collection', slug: 'winter-collection' },
    retailPrice: 2100,
    moq: 1,
    isActive: true,
    createdAt: new Date('2026-02-10T08:00:00Z'),
    images: [
      { id: 9, url: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=600&auto=format&fit=crop&q=80', isPrimary: true },
    ],
    variants: [
      { id: 601, size: 'M', color: 'Charcoal Grey', stock: 12, sku: 'HOD-GRY-M' },
      { id: 602, size: 'L', color: 'Charcoal Grey', stock: 16, sku: 'HOD-GRY-L' },
      { id: 603, size: 'XL', color: 'Charcoal Grey', stock: 8, sku: 'HOD-GRY-XL' },
      { id: 604, size: 'L', color: 'Olive Green', stock: 7, sku: 'HOD-OLV-L' },
    ],
  },
  {
    id: 7,
    name: 'Lightweight Breathable Summer Linen Shirt',
    slug: 'lightweight-breathable-summer-linen-shirt',
    description: 'Pure French linen blend with mandarin collar. Ultra-breathable, cooling, and effortlessly stylish.',
    categoryId: 7,
    category: { id: 7, name: 'Summer Collection', slug: 'summer-collection' },
    retailPrice: 1750,
    moq: 1,
    isActive: true,
    createdAt: new Date('2026-02-12T08:00:00Z'),
    images: [
      { id: 10, url: 'https://images.unsplash.com/photo-1603252109303-2751441dd157?w=600&auto=format&fit=crop&q=80', isPrimary: true },
    ],
    variants: [
      { id: 701, size: 'M', color: 'Beige', stock: 8, sku: 'LIN-BGE-M' },
      { id: 702, size: 'L', color: 'Beige', stock: 10, sku: 'LIN-BGE-L' },
      { id: 703, size: 'M', color: 'White', stock: 12, sku: 'LIN-WHT-M' },
      { id: 704, size: 'L', color: 'White', stock: 9, sku: 'LIN-WHT-L' },
    ],
  },
  {
    id: 8,
    name: 'Quick-Dry Athletic Track Pants',
    slug: 'quick-dry-athletic-track-pants',
    description: 'Polyester-spandex sports joggers featuring zippered pockets, elastic waistband, and sweat-wicking technology.',
    categoryId: 8,
    category: { id: 8, name: 'Sportswear', slug: 'sportswear' },
    retailPrice: 1250,
    moq: 1,
    isActive: true,
    createdAt: new Date('2026-02-15T08:00:00Z'),
    images: [
      { id: 11, url: 'https://images.unsplash.com/photo-1552902865-b72c031ac5ea?w=600&auto=format&fit=crop&q=80', isPrimary: true },
    ],
    variants: [
      { id: 801, size: 'M', color: 'Black', stock: 14, sku: 'TRK-BLK-M' },
      { id: 802, size: 'L', color: 'Black', stock: 18, sku: 'TRK-BLK-L' },
      { id: 803, size: 'XL', color: 'Black', stock: 11, sku: 'TRK-BLK-XL' },
    ],
  },
];

/**
 * Clean product to ensure wholesale price is never leaked
 */
const attachAvailableStockToProducts = async (products = []) => {
  const variantIds = [];
  for (const p of products) {
    for (const v of p.variants || []) {
      if (v.id) variantIds.push(v.id);
    }
  }
  const reservedMap = await getActiveReservedByVariantIds(variantIds);
  return products.map((p) => ({
    ...p,
    variants: (p.variants || []).map((v) => {
      const physicalStock = v.stock || 0;
      const reservedStock = reservedMap.get(v.id) || 0;
      const availableStock = Math.max(0, physicalStock - reservedStock);
      return {
        ...v,
        physicalStock,
        reservedStock,
        stock: availableStock,
      };
    }),
  }));
};

const cleanRetailProduct = (product) => {
  const { wholesalePrice, wholesaleDiscountPct, internalNotes, ...safeProduct } = product;

  // Compute total available stock across variants
  const totalStock = (safeProduct.variants || []).reduce((acc, v) => acc + (v.stock || 0), 0);

  // Extract distinct sizes & colors
  const availableSizes = [...new Set((safeProduct.variants || []).map((v) => v.size))];
  const availableColors = [...new Set((safeProduct.variants || []).map((v) => v.color))];

  return {
    ...safeProduct,
    ...serializePreOrderFields(safeProduct),
    basePrice: Number(safeProduct.basePrice ?? safeProduct.retailPrice),
    retailDiscountPct: Number(safeProduct.retailDiscountPct || 0),
    retailPrice: Number(safeProduct.retailPrice),
    totalStock,
    availableSizes,
    availableColors,
    inStock: safeProduct.isPreOrder ? Boolean(safeProduct.preOrderEnabled) : totalStock > 0,
  };
};

/**
 * Get retail products with search, filtering, sorting, and pagination
 */
function parseCsvList(val) {
  return String(val || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function buildSingleWordSearchOr(word) {
  return {
    OR: [
      { name: { contains: word, mode: 'insensitive' } },
      { description: { contains: word, mode: 'insensitive' } },
      { category: { name: { contains: word, mode: 'insensitive' } } },
      {
        variants: {
          some: {
            OR: [
              { sku: { contains: word, mode: 'insensitive' } },
              { color: { contains: word, mode: 'insensitive' } },
            ],
          },
        },
      },
    ],
  };
}

function buildSearchClause(search) {
  const trimmed = typeof search === 'string' ? search.trim() : '';
  if (!trimmed) return {};
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length <= 1) {
    return buildSingleWordSearchOr(trimmed);
  }
  return {
    OR: [
      buildSingleWordSearchOr(trimmed),
      { AND: words.map((w) => buildSingleWordSearchOr(w)) },
    ],
  };
}

function computeSearchRank(product, search) {
  const q = (search || '').trim().toLowerCase();
  if (!q) return 5;
  const words = q.split(/\s+/).filter(Boolean);
  const name = (product.name || '').toLowerCase();
  const desc = (product.description || '').toLowerCase();
  const cat = (product.category?.name || '').toLowerCase();

  if (name === q) return 1;
  if (name.startsWith(q)) return 2;
  if (name.includes(q) || (words.length > 1 && words.every((w) => name.includes(w)))) return 3;
  if (desc.includes(q) || (words.length > 1 && words.every((w) => desc.includes(w)))) return 4;
  if (cat.includes(q) || (words.length > 1 && words.every((w) => cat.includes(w)))) return 5;
  return 6;
}

function compareBySecondarySort(a, b, sortBy, priceField = 'retailPrice') {
  if (sortBy === 'price_asc') {
    const diff = Number(a[priceField] || 0) - Number(b[priceField] || 0);
    if (diff !== 0) return diff;
  } else if (sortBy === 'price_desc') {
    const diff = Number(b[priceField] || 0) - Number(a[priceField] || 0);
    if (diff !== 0) return diff;
  } else if (sortBy === 'name_asc') {
    const cmp = (a.name || '').localeCompare(b.name || '');
    if (cmp !== 0) return cmp;
  } else if (sortBy === 'best_selling') {
    const diff = Number(Boolean(b.isBestSeller)) - Number(Boolean(a.isBestSeller));
    if (diff !== 0) return diff;
  } else if (sortBy === 'featured' || sortBy === 'default') {
    const diff = Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
    if (diff !== 0) return diff;
  }
  const dateDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  if (dateDiff !== 0) return dateDiff;
  return a.id - b.id;
}

async function queryProductsWithSearchAndRemaining({
  baseFilterArgs,
  search,
  sortBy,
  priceField,
  select,
  pageNum,
  limitNum,
  includeRemaining,
  remainingPage = 1,
  remainingLimit = 12,
}) {
  const trimmedSearch = typeof search === 'string' ? search.trim() : '';
  const where = buildProductFilterWhere({ ...baseFilterArgs, search: trimmedSearch });
  const orderBy = buildProductSortOrder(sortBy, priceField);
  const skip = (pageNum - 1) * limitNum;

  if (!trimmedSearch) {
    const [products, totalCount, facets] = await Promise.all([
      prisma.product.findMany({ where, orderBy, skip, take: limitNum, select }),
      prisma.product.count({ where }),
      getActiveVariantFacets(baseFilterArgs.storefront),
    ]);
    return {
      products,
      totalCount,
      facets,
      matchingIds: [],
      remainingProducts: null,
      remainingTotalCount: 0,
    };
  }

  // Ranked search: fetch lightweight candidate metadata matching DB filter, rank deterministically
  const candidates = await prisma.product.findMany({
    where,
    select: {
      id: true,
      name: true,
      description: true,
      isBestSeller: true,
      isFeatured: true,
      createdAt: true,
      [priceField]: true,
      category: { select: { name: true } },
    },
  });

  candidates.sort((a, b) => {
    const rankDiff = computeSearchRank(a, trimmedSearch) - computeSearchRank(b, trimmedSearch);
    if (rankDiff !== 0) return rankDiff;
    return compareBySecondarySort(a, b, sortBy, priceField);
  });

  const matchingIds = candidates.map((c) => c.id);
  const totalCount = matchingIds.length;
  const pageIds = matchingIds.slice(skip, skip + limitNum);

  const remPageNum = Math.max(1, parseInt(remainingPage, 10) || 1);
  const remLimitNum = Math.max(1, Math.min(50, parseInt(remainingLimit, 10) || 12));
  const remSkip = (remPageNum - 1) * remLimitNum;
  const wantsRemaining = includeRemaining === 'true' || includeRemaining === true;

  const remWhere = wantsRemaining
    ? buildProductFilterWhere({
        ...baseFilterArgs,
        search: '',
        excludeIds: matchingIds,
      })
    : null;

  const [pageRows, facets, remainingRows, remainingTotalCount] = await Promise.all([
    pageIds.length > 0
      ? prisma.product.findMany({ where: { id: { in: pageIds } }, select })
      : Promise.resolve([]),
    getActiveVariantFacets(baseFilterArgs.storefront),
    wantsRemaining
      ? prisma.product.findMany({
          where: remWhere,
          orderBy,
          skip: remSkip,
          take: remLimitNum,
          select,
        })
      : Promise.resolve(null),
    wantsRemaining ? prisma.product.count({ where: remWhere }) : Promise.resolve(0),
  ]);

  const rowById = new Map(pageRows.map((r) => [r.id, r]));
  const orderedProducts = pageIds.map((id) => rowById.get(id)).filter(Boolean);

  return {
    products: orderedProducts,
    totalCount,
    facets,
    matchingIds,
    remainingProducts: remainingRows,
    remainingTotalCount,
    remPageNum,
    remLimitNum,
  };
}

function buildProductFilterWhere({
  storefront,
  search,
  categoryId,
  minPrice,
  maxPrice,
  size,
  color,
  inStock,
  featured,
  newArrival,
  bestSeller,
  onSale,
  excludeIds,
  priceField = 'retailPrice',
  discountField = 'retailDiscountPct',
}) {
  const categoryIds = parseCsvList(categoryId)
    .map((x) => parseInt(x, 10))
    .filter((n) => !isNaN(n));
  const excludeIdList = Array.isArray(excludeIds)
    ? excludeIds.map((x) => parseInt(x, 10)).filter((n) => !isNaN(n))
    : parseCsvList(excludeIds)
        .map((x) => parseInt(x, 10))
        .filter((n) => !isNaN(n));
  const sizes = parseCsvList(size);
  const colors = parseCsvList(color);

  const andClauses = [];
  if (sizes.length > 0 || colors.length > 0 || inStock === 'true') {
    andClauses.push({
      variants: {
        some: {
          ...(sizes.length > 0 && { size: { in: sizes, mode: 'insensitive' } }),
          ...(colors.length > 0 && { color: { in: colors, mode: 'insensitive' } }),
          ...(inStock === 'true' && { stock: { gt: 0 } }),
        },
      },
    });
  }
  if (inStock === 'false') {
    andClauses.push({
      variants: {
        none: { stock: { gt: 0 } },
      },
    });
  }
  const searchClause = buildSearchClause(search);
  if (Object.keys(searchClause).length > 0) {
    andClauses.push(searchClause);
  }

  const minP = minPrice && !isNaN(parseFloat(minPrice)) ? Math.max(0.01, parseFloat(minPrice)) : 0.01;
  const maxP = maxPrice && !isNaN(parseFloat(maxPrice)) ? parseFloat(maxPrice) : undefined;

  const visibilityWhere = storefront
    ? getProductVisibilityWhere(storefront)
    : { isActive: true };

  return {
    ...visibilityWhere,
    [priceField]: {
      gt: minP > 0.01 ? undefined : 0,
      ...(minP > 0.01 && { gte: minP }),
      ...(maxP !== undefined && { lte: maxP }),
    },
    ...(excludeIdList.length > 0 && { id: { notIn: excludeIdList } }),
    ...(categoryIds.length === 1 && { categoryId: categoryIds[0] }),
    ...(categoryIds.length > 1 && { categoryId: { in: categoryIds } }),
    ...(featured === 'true' && { isFeatured: true }),
    ...(newArrival === 'true' && { isNewArrival: true }),
    ...(bestSeller === 'true' && { isBestSeller: true }),
    ...(onSale === 'true' && { [discountField]: { gt: 0 } }),
    ...(andClauses.length > 0 ? { AND: andClauses } : {}),
  };
}

function buildProductSortOrder(sortBy, priceField = 'retailPrice') {
  if (sortBy === 'price_asc') return { [priceField]: 'asc' };
  if (sortBy === 'price_desc') return { [priceField]: 'desc' };
  if (sortBy === 'name_asc') return { name: 'asc' };
  if (sortBy === 'best_selling') return [{ isBestSeller: 'desc' }, { createdAt: 'desc' }];
  if (sortBy === 'featured' || sortBy === 'default') {
    return [{ isFeatured: 'desc' }, { createdAt: 'desc' }];
  }
  return { createdAt: 'desc' };
}

const STANDARD_SIZE_ORDER = [
  'XXS',
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  '2XL',
  'XXXL',
  '3XL',
  '4XL',
  '5XL',
];

function formatFacetLabel(raw = '') {
  const cleaned = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  return cleaned
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

function compareSizes(a, b) {
  const ua = String(a || '').trim().toUpperCase();
  const ub = String(b || '').trim().toUpperCase();
  const ia = STANDARD_SIZE_ORDER.indexOf(ua);
  const ib = STANDARD_SIZE_ORDER.indexOf(ub);
  if (ia !== -1 && ib !== -1) return ia - ib;
  if (ia !== -1) return -1;
  if (ib !== -1) return 1;

  const numA = parseFloat(ua);
  const numB = parseFloat(ub);
  const hasNumA = !Number.isNaN(numA) && /^\d/.test(ua);
  const hasNumB = !Number.isNaN(numB) && /^\d/.test(ub);
  if (hasNumA && hasNumB && numA !== numB) return numA - numB;
  if (hasNumA && !hasNumB) return -1;
  if (!hasNumA && hasNumB) return 1;

  return ua.localeCompare(ub, undefined, { numeric: true, sensitivity: 'base' });
}

async function getActiveVariantFacets(storefront) {
  const productWhere = storefront
    ? getProductVisibilityWhere(storefront)
    : { isActive: true };
  const rows = await prisma.productVariant.findMany({
    where: { product: productWhere },
    select: { size: true, color: true, stock: true },
  });
  const sizeMap = new Map();
  const colorMap = new Map();

  for (const r of rows) {
    if (r.size && String(r.size).trim()) {
      const displaySize = String(r.size).trim();
      const key = displaySize.toLowerCase();
      const prev = sizeMap.get(key);
      if (prev) {
        prev.inStock = prev.inStock || r.stock > 0;
      } else {
        sizeMap.set(key, { value: displaySize, inStock: r.stock > 0 });
      }
    }
    if (r.color && String(r.color).trim()) {
      const key = String(r.color).trim().toLowerCase();
      const displayColor = formatFacetLabel(r.color);
      const prev = colorMap.get(key);
      if (prev) {
        prev.inStock = prev.inStock || r.stock > 0;
      } else {
        colorMap.set(key, { value: displayColor, inStock: r.stock > 0 });
      }
    }
  }

  return {
    sizes: Array.from(sizeMap.values()).sort((a, b) => compareSizes(a.value, b.value)),
    colors: Array.from(colorMap.values()).sort((a, b) => a.value.localeCompare(b.value)),
  };
}

export const getRetailProducts = async ({
  search,
  categoryId,
  minPrice,
  maxPrice,
  size,
  color,
  inStock,
  featured,
  newArrival,
  bestSeller,
  onSale,
  excludeIds,
  includeRemaining,
  remainingPage = 1,
  remainingLimit = 12,
  sortBy = 'newest',
  page = 1,
  limit = 12,
}) => {
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.max(1, Math.min(50, parseInt(limit, 10) || 12));

  try {
    const retailSelect = {
      id: true,
      name: true,
      slug: true,
      description: true,
      categoryId: true,
      category: {
        select: { id: true, name: true, slug: true },
      },
      basePrice: true,
      retailDiscountPct: true,
      retailPrice: true,
      moq: true,
      isActive: true,
      showOnRetail: true,
      showOnWholesale: true,
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      isPreOrder: true,
      preOrderEnabled: true,
      preOrderExpectedArrival: true,
      preOrderEstimatedDelivery: true,
      preOrderQuantityLimit: true,
      preOrderSoldCount: true,
      preOrderDescription: true,
      preOrderStartDate: true,
      preOrderEndDate: true,
      createdAt: true,
      images: {
        select: { id: true, url: true, isPrimary: true },
        orderBy: { isPrimary: 'desc' },
      },
      variants: {
        select: { id: true, size: true, color: true, stock: true, sku: true },
      },
    };

    const {
      products,
      totalCount,
      facets,
      matchingIds,
      remainingProducts,
      remainingTotalCount,
      remPageNum,
      remLimitNum,
    } = await queryProductsWithSearchAndRemaining({
      baseFilterArgs: {
        storefront: 'RETAIL',
        categoryId,
        minPrice,
        maxPrice,
        size,
        color,
        inStock,
        featured,
        newArrival,
        bestSeller,
        onSale,
        excludeIds,
        priceField: 'retailPrice',
        discountField: 'retailDiscountPct',
      },
      search,
      sortBy,
      priceField: 'retailPrice',
      select: retailSelect,
      pageNum,
      limitNum,
      includeRemaining,
      remainingPage,
      remainingLimit,
    });

    const withAvailable = await attachAvailableStockToProducts(products);
    const remWithAvailable = remainingProducts
      ? await attachAvailableStockToProducts(remainingProducts)
      : null;

    const allIds = [
      ...withAvailable.map((p) => p.id),
      ...(remWithAvailable ? remWithAvailable.map((p) => p.id) : []),
    ];
    const reviewAggs = allIds.length
      ? await prisma.review.groupBy({
          by: ['productId'],
          where: { productId: { in: allIds }, status: 'APPROVED' },
          _avg: { rating: true },
          _count: { rating: true },
        })
      : [];
    const reviewMap = Object.fromEntries(
      reviewAggs.map((r) => [
        r.productId,
        {
          averageRating: Number((r._avg.rating || 0).toFixed(1)),
          reviewCount: r._count.rating || 0,
        },
      ])
    );
    const mapRetailItem = (p) => ({
      ...cleanRetailProduct(p),
      isFeatured: Boolean(p.isFeatured),
      isNewArrival: Boolean(p.isNewArrival),
      isBestSeller: Boolean(p.isBestSeller),
      averageRating: reviewMap[p.id]?.averageRating || 0,
      reviewCount: reviewMap[p.id]?.reviewCount || 0,
    });

    return {
      products: withAvailable.map(mapRetailItem),
      ...(remWithAvailable !== null && {
        matchingIds,
        remainingProducts: remWithAvailable.map(mapRetailItem),
        remainingPagination: {
          total: remainingTotalCount,
          page: remPageNum,
          limit: remLimitNum,
          totalPages: Math.ceil(remainingTotalCount / remLimitNum) || 1,
        },
      }),
      facets,
      pagination: {
        total: totalCount,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(totalCount / limitNum) || 1,
      },
    };
  } catch (error) {
    console.error('[product.service] getRetailProducts failed:', error.message);
    if (error.statusCode) throw error;
    const dbErr = new Error('Unable to load retail catalogue from database. Please try again later.');
    dbErr.statusCode = 503;
    throw dbErr;

    // Unreachable fallback kept below only for reference; DB errors now surface cleanly as 503.

    // Filter in-memory fallback
    let filtered = [...SAMPLE_RETAIL_PRODUCTS];

    if (categoryId) {
      filtered = filtered.filter((p) => p.categoryId === parseInt(categoryId, 10));
    }
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (p) => p.name.toLowerCase().includes(q) || (p.description && p.description.toLowerCase().includes(q))
      );
    }
    if (minPrice) {
      filtered = filtered.filter((p) => p.retailPrice >= parseFloat(minPrice));
    }
    if (maxPrice) {
      filtered = filtered.filter((p) => p.retailPrice <= parseFloat(maxPrice));
    }
    if (size) {
      filtered = filtered.filter((p) => p.variants.some((v) => v.size.toLowerCase() === size.toLowerCase()));
    }
    if (color) {
      filtered = filtered.filter((p) => p.variants.some((v) => v.color.toLowerCase() === color.toLowerCase()));
    }

    if (sortBy === 'price_asc') {
      filtered.sort((a, b) => a.retailPrice - b.retailPrice);
    } else if (sortBy === 'price_desc') {
      filtered.sort((a, b) => b.retailPrice - a.retailPrice);
    } else {
      filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    const totalCount = filtered.length;
    const paginated = filtered.slice(skip, skip + limitNum).map(cleanRetailProduct);

    return {
      products: paginated,
      pagination: {
        total: totalCount,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(totalCount / limitNum),
      },
    };
  }
};

/**
 * Get single retail product by slug (NO wholesalePrice)
 */
export const getRetailProductBySlug = async (slug) => {
  try {
    const product = await prisma.product.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        categoryId: true,
        category: {
          select: { id: true, name: true, slug: true, sizeGuide: true, isActive: true, showOnRetail: true },
        },
        basePrice: true,
        retailDiscountPct: true,
        retailPrice: true,
        moq: true,
        isActive: true,
        showOnRetail: true,
        showOnWholesale: true,
        isFeatured: true,
        isNewArrival: true,
        isBestSeller: true,
        isPreOrder: true,
        preOrderEnabled: true,
        preOrderExpectedArrival: true,
        preOrderEstimatedDelivery: true,
        preOrderQuantityLimit: true,
        preOrderSoldCount: true,
        preOrderDescription: true,
        preOrderStartDate: true,
        preOrderEndDate: true,
        details: true,
        createdAt: true,
        images: {
          select: { id: true, url: true, isPrimary: true },
          orderBy: { isPrimary: 'desc' },
        },
        variants: {
          select: { id: true, size: true, color: true, stock: true, sku: true },
        },
      },
    });

    if (
      !product ||
      !product.isActive ||
      !product.showOnRetail ||
      product.category?.isActive === false ||
      product.category?.showOnRetail === false
    ) {
      const err = new Error('Product not found');
      err.statusCode = 404;
      throw err;
    }

    const [withAvailable] = await attachAvailableStockToProducts([product]);

    // Review aggregation (approved only)
    const revAgg = await prisma.review.aggregate({
      where: { productId: product.id, status: 'APPROVED' },
      _avg: { rating: true },
      _count: { rating: true },
    });

    const detailsObj = product.details && typeof product.details === 'object' ? product.details : {};
    const fbtIds = Array.isArray(detailsObj.fbtProductIds) ? detailsObj.fbtProductIds.map(Number).filter(Boolean) : [];
    const relIds = Array.isArray(detailsObj.relatedProductIds) ? detailsObj.relatedProductIds.map(Number).filter(Boolean) : [];

    // Complementary products for Frequently Bought Together
    const retailVisibilityWhere = getProductVisibilityWhere('RETAIL');
    const fbtRaw = await prisma.product.findMany({
      where: fbtIds.length > 0
        ? { id: { in: fbtIds, not: product.id }, ...retailVisibilityWhere }
        : {
            id: { not: product.id },
            ...retailVisibilityWhere,
            category: {
              isActive: true,
              showOnRetail: true,
              slug: { in: ['accessories', 'shoes', 'gift-sets', 'newborn-clothing', 'mother-baby-essentials'] },
            },
          },
      take: 2,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, name: true, slug: true, categoryId: true,
        category: { select: { id: true, name: true, slug: true } },
        basePrice: true, retailDiscountPct: true, retailPrice: true, moq: true, isActive: true,
        images: { select: { id: true, url: true, isPrimary: true }, orderBy: { isPrimary: 'desc' } },
        variants: { select: { id: true, size: true, color: true, stock: true, sku: true } },
      },
    });
    const fbtAvail = await attachAvailableStockToProducts(fbtRaw);

    // Related products for Right Column ("More Products")
    const relRaw = await prisma.product.findMany({
      where: relIds.length > 0
        ? { id: { in: relIds, not: product.id }, ...retailVisibilityWhere }
        : { id: { not: product.id }, ...retailVisibilityWhere },
      take: 8,
      orderBy: [{ categoryId: product.categoryId ? 'asc' : 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true, name: true, slug: true, categoryId: true,
        category: { select: { id: true, name: true, slug: true } },
        basePrice: true, retailDiscountPct: true, retailPrice: true, moq: true, isActive: true,
        images: { select: { id: true, url: true, isPrimary: true }, orderBy: { isPrimary: 'desc' } },
        variants: { select: { id: true, size: true, color: true, stock: true, sku: true } },
      },
    });
    const sortedRel = relRaw
      .sort((a, b) => (a.categoryId === product.categoryId ? -1 : b.categoryId === product.categoryId ? 1 : 0))
      .slice(0, 4);
    const relAvail = await attachAvailableStockToProducts(sortedRel);

    return {
      ...cleanRetailProduct(withAvailable),
      averageRating: Number((revAgg._avg?.rating || 0).toFixed(1)),
      reviewCount: revAgg._count?.rating || 0,
      fbtProducts: fbtAvail.map(cleanRetailProduct),
      relatedProducts: relAvail.map(cleanRetailProduct),
    };
  } catch (error) {
    if (error.statusCode === 404) throw error;

    // Fallback search
    const found = SAMPLE_RETAIL_PRODUCTS.find((p) => p.slug === slug);
    if (!found) {
      const err = new Error('Product not found');
      err.statusCode = 404;
      throw err;
    }
    return cleanRetailProduct(found);
  }
};

// ═══════════════════════════════════════════════════════════════
//  WHOLESALE PRODUCTS & B2B CART VALIDATION (AUTHORIZED ACCESS ONLY)
// ═══════════════════════════════════════════════════════════════

export const SAMPLE_WHOLESALE_PRODUCTS = [
  {
    id: 1,
    name: 'Premium Oxford Cotton Casual Shirt (Bulk Lot)',
    slug: 'premium-oxford-cotton-casual-shirt',
    description: '100% combed cotton, breathable fabric tailored for comfort and elegance. B2B wholesale lot with bulk packaging.',
    categoryId: 1,
    category: { id: 1, name: "Men's Shirts", slug: 'mens-shirts' },
    retailPrice: 1650,
    wholesalePrice: 980,
    moq: 15,
    isActive: true,
    createdAt: new Date('2026-01-10T08:00:00Z'),
    images: [
      { id: 1, url: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=600&auto=format&fit=crop&q=80', isPrimary: true },
      { id: 2, url: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=600&auto=format&fit=crop&q=80', isPrimary: false },
    ],
    variants: [
      { id: 101, size: 'M', color: 'White', stock: 120, sku: 'OXF-WHT-M' },
      { id: 102, size: 'L', color: 'White', stock: 150, sku: 'OXF-WHT-L' },
      { id: 103, size: 'XL', color: 'White', stock: 90, sku: 'OXF-WHT-XL' },
      { id: 104, size: 'M', color: 'Sky Blue', stock: 110, sku: 'OXF-BLU-M' },
      { id: 105, size: 'L', color: 'Sky Blue', stock: 140, sku: 'OXF-BLU-L' },
    ],
  },
  {
    id: 2,
    name: 'Slim-Fit Stretch Denim Jeans (Trade Bundle)',
    slug: 'slim-fit-stretch-denim-jeans',
    description: 'Durable 12oz denim with 2% elastane. Factory packed wholesale cartons ready for retail display.',
    categoryId: 2,
    category: { id: 2, name: "Men's Pants", slug: 'mens-pants' },
    retailPrice: 2200,
    wholesalePrice: 1350,
    moq: 20,
    isActive: true,
    createdAt: new Date('2026-01-15T08:00:00Z'),
    images: [
      { id: 3, url: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=600&auto=format&fit=crop&q=80', isPrimary: true },
      { id: 4, url: 'https://images.unsplash.com/photo-1582418702059-97ebafb35d09?w=600&auto=format&fit=crop&q=80', isPrimary: false },
    ],
    variants: [
      { id: 201, size: '30', color: 'Dark Indigo', stock: 100, sku: 'JNS-IND-30' },
      { id: 202, size: '32', color: 'Dark Indigo', stock: 180, sku: 'JNS-IND-32' },
      { id: 203, size: '34', color: 'Dark Indigo', stock: 140, sku: 'JNS-IND-34' },
      { id: 204, size: '32', color: 'Faded Black', stock: 80, sku: 'JNS-BLK-32' },
      { id: 205, size: '34', color: 'Faded Black', stock: 95, sku: 'JNS-BLK-34' },
    ],
  },
  {
    id: 3,
    name: 'Floral Embroidered Cotton Kurti (Wholesale)',
    slug: 'floral-embroidered-cotton-kurti',
    description: 'Traditional handcrafted women tunics. Assorted size sets packed for boutique reseller distribution.',
    categoryId: 3,
    category: { id: 3, name: "Women's Tops", slug: 'womens-tops' },
    retailPrice: 1850,
    wholesalePrice: 1100,
    moq: 12,
    isActive: true,
    createdAt: new Date('2026-01-20T08:00:00Z'),
    images: [
      { id: 5, url: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=600&auto=format&fit=crop&q=80', isPrimary: true },
      { id: 6, url: 'https://images.unsplash.com/photo-1618244972963-dbee1a7edc95?w=600&auto=format&fit=crop&q=80', isPrimary: false },
    ],
    variants: [
      { id: 301, size: 'S', color: 'Maroon', stock: 75, sku: 'KRT-MRN-S' },
      { id: 302, size: 'M', color: 'Maroon', stock: 110, sku: 'KRT-MRN-M' },
      { id: 303, size: 'L', color: 'Maroon', stock: 95, sku: 'KRT-MRN-L' },
      { id: 304, size: 'M', color: 'Emerald Green', stock: 80, sku: 'KRT-GRN-M' },
      { id: 305, size: 'L', color: 'Emerald Green', stock: 90, sku: 'KRT-GRN-L' },
    ],
  },
  {
    id: 4,
    name: 'Anarkali Festive Three-Piece Set (Bulk)',
    slug: 'anarkali-style-festive-three-piece-set',
    description: 'Festive Georgette Anarkali dress paired with silk dupatta and matching churidar pants.',
    categoryId: 4,
    category: { id: 4, name: "Women's Dresses", slug: 'womens-dresses' },
    retailPrice: 4500,
    wholesalePrice: 2800,
    moq: 10,
    isActive: true,
    createdAt: new Date('2026-02-01T08:00:00Z'),
    images: [
      { id: 7, url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=600&auto=format&fit=crop&q=80', isPrimary: true },
    ],
    variants: [
      { id: 401, size: 'M', color: 'Navy Blue', stock: 50, sku: 'ANK-NVY-M' },
      { id: 402, size: 'L', color: 'Navy Blue', stock: 65, sku: 'ANK-NVY-L' },
      { id: 403, size: 'XL', color: 'Navy Blue', stock: 45, sku: 'ANK-NVY-XL' },
    ],
  },
  {
    id: 5,
    name: 'Classic Pique Cotton Polo T-Shirt (Case Pack)',
    slug: 'classic-pique-cotton-polo-t-shirt',
    description: 'Heavyweight pique cotton with rib-knit collar. Pre-shrunk fabric. Master carton of 30 units.',
    categoryId: 1,
    category: { id: 1, name: "Men's Shirts", slug: 'mens-shirts' },
    retailPrice: 950,
    wholesalePrice: 520,
    moq: 25,
    isActive: true,
    createdAt: new Date('2026-02-05T08:00:00Z'),
    images: [
      { id: 8, url: 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?w=600&auto=format&fit=crop&q=80', isPrimary: true },
    ],
    variants: [
      { id: 501, size: 'M', color: 'Black', stock: 220, sku: 'POL-BLK-M' },
      { id: 502, size: 'L', color: 'Black', stock: 250, sku: 'POL-BLK-L' },
      { id: 503, size: 'XL', color: 'Black', stock: 180, sku: 'POL-BLK-XL' },
      { id: 504, size: 'M', color: 'White', stock: 150, sku: 'POL-WHT-M' },
      { id: 505, size: 'L', color: 'White', stock: 190, sku: 'POL-WHT-L' },
    ],
  },
  {
    id: 6,
    name: 'Fleece Lined Pullover Winter Hoodie (Lot)',
    slug: 'fleece-lined-pullover-winter-hoodie',
    description: 'Cozy 340 GSM organic fleece hoodie with kangaroo pocket. Seasonal bulk wholesale carton.',
    categoryId: 6,
    category: { id: 6, name: 'Winter Collection', slug: 'winter-collection' },
    retailPrice: 2100,
    wholesalePrice: 1250,
    moq: 15,
    isActive: true,
    createdAt: new Date('2026-02-10T08:00:00Z'),
    images: [
      { id: 9, url: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=600&auto=format&fit=crop&q=80', isPrimary: true },
    ],
    variants: [
      { id: 601, size: 'M', color: 'Charcoal Grey', stock: 120, sku: 'HOD-GRY-M' },
      { id: 602, size: 'L', color: 'Charcoal Grey', stock: 160, sku: 'HOD-GRY-L' },
      { id: 603, size: 'XL', color: 'Charcoal Grey', stock: 80, sku: 'HOD-GRY-XL' },
      { id: 604, size: 'L', color: 'Olive Green', stock: 75, sku: 'HOD-OLV-L' },
    ],
  },
  {
    id: 7,
    name: 'Breathable Summer Linen Shirt (Wholesale)',
    slug: 'lightweight-breathable-summer-linen-shirt',
    description: 'Pure French linen blend with mandarin collar. Packed in export cartons.',
    categoryId: 7,
    category: { id: 7, name: 'Summer Collection', slug: 'summer-collection' },
    retailPrice: 1750,
    wholesalePrice: 1050,
    moq: 18,
    isActive: true,
    createdAt: new Date('2026-02-12T08:00:00Z'),
    images: [
      { id: 10, url: 'https://images.unsplash.com/photo-1603252109303-2751441dd157?w=600&auto=format&fit=crop&q=80', isPrimary: true },
    ],
    variants: [
      { id: 701, size: 'M', color: 'Beige', stock: 85, sku: 'LIN-BGE-M' },
      { id: 702, size: 'L', color: 'Beige', stock: 105, sku: 'LIN-BGE-L' },
      { id: 703, size: 'M', color: 'White', stock: 120, sku: 'LIN-WHT-M' },
      { id: 704, size: 'L', color: 'White', stock: 95, sku: 'LIN-WHT-L' },
    ],
  },
  {
    id: 8,
    name: 'Quick-Dry Athletic Track Pants (Bulk)',
    slug: 'quick-dry-athletic-track-pants',
    description: 'Polyester-spandex sports joggers featuring zippered pockets and sweat-wicking technology.',
    categoryId: 8,
    category: { id: 8, name: 'Sportswear', slug: 'sportswear' },
    retailPrice: 1250,
    wholesalePrice: 750,
    moq: 20,
    isActive: true,
    createdAt: new Date('2026-02-15T08:00:00Z'),
    images: [
      { id: 11, url: 'https://images.unsplash.com/photo-1552902865-b72c031ac5ea?w=600&auto=format&fit=crop&q=80', isPrimary: true },
    ],
    variants: [
      { id: 801, size: 'M', color: 'Black', stock: 140, sku: 'TRK-BLK-M' },
      { id: 802, size: 'L', color: 'Black', stock: 180, sku: 'TRK-BLK-L' },
      { id: 803, size: 'XL', color: 'Black', stock: 110, sku: 'TRK-BLK-XL' },
    ],
  },
];

/**
 * Format wholesale product including wholesale price and MOQ
 */
const cleanWholesaleProduct = (product) => {
  const totalStock = (product.variants || []).reduce((acc, v) => acc + (v.stock || 0), 0);
  const availableSizes = [...new Set((product.variants || []).map((v) => v.size))];
  const availableColors = [...new Set((product.variants || []).map((v) => v.color))];

  return {
    ...product,
    ...serializePreOrderFields(product),
    basePrice: Number(product.basePrice ?? product.retailPrice),
    retailDiscountPct: Number(product.retailDiscountPct || 0),
    wholesaleDiscountPct: Number(product.wholesaleDiscountPct || 0),
    retailPrice: Number(product.retailPrice),
    wholesalePrice: Number(product.wholesalePrice),
    moq: parseInt(product.moq, 10) || 1,
    totalStock,
    availableSizes,
    availableColors,
    inStock: product.isPreOrder ? Boolean(product.preOrderEnabled) : totalStock >= (product.moq || 1),
  };
};

/**
 * Get wholesale products (Protected: Requires WHOLESALE_CUSTOMER or ADMIN)
 */
export const getWholesaleProducts = async ({
  search,
  categoryId,
  minPrice,
  maxPrice,
  size,
  color,
  inStock,
  featured,
  newArrival,
  bestSeller,
  onSale,
  excludeIds,
  includeRemaining,
  remainingPage = 1,
  remainingLimit = 12,
  sortBy = 'newest',
  page = 1,
  limit = 12,
} = {}) => {
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.max(1, Math.min(50, parseInt(limit, 10) || 12));

  try {
    const wholesaleSelect = {
      id: true,
      name: true,
      slug: true,
      description: true,
      categoryId: true,
      category: {
        select: { id: true, name: true, slug: true },
      },
      basePrice: true,
      retailDiscountPct: true,
      wholesaleDiscountPct: true,
      retailPrice: true,
      wholesalePrice: true,
      moq: true,
      isActive: true,
      showOnRetail: true,
      showOnWholesale: true,
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      isPreOrder: true,
      preOrderEnabled: true,
      preOrderExpectedArrival: true,
      preOrderEstimatedDelivery: true,
      preOrderQuantityLimit: true,
      preOrderSoldCount: true,
      preOrderDescription: true,
      preOrderStartDate: true,
      preOrderEndDate: true,
      createdAt: true,
      images: {
        select: { id: true, url: true, isPrimary: true },
        orderBy: { isPrimary: 'desc' },
      },
      variants: {
        select: { id: true, size: true, color: true, stock: true, sku: true },
      },
    };

    const {
      products,
      totalCount,
      facets,
      matchingIds,
      remainingProducts,
      remainingTotalCount,
      remPageNum,
      remLimitNum,
    } = await queryProductsWithSearchAndRemaining({
      baseFilterArgs: {
        storefront: 'WHOLESALE',
        categoryId,
        minPrice,
        maxPrice,
        size,
        color,
        inStock,
        featured,
        newArrival,
        bestSeller,
        onSale,
        excludeIds,
        priceField: 'wholesalePrice',
        discountField: 'wholesaleDiscountPct',
      },
      search,
      sortBy,
      priceField: 'wholesalePrice',
      select: wholesaleSelect,
      pageNum,
      limitNum,
      includeRemaining,
      remainingPage,
      remainingLimit,
    });

    const withAvailable = await attachAvailableStockToProducts(products);
    const remWithAvailable = remainingProducts
      ? await attachAvailableStockToProducts(remainingProducts)
      : null;

    return {
      products: withAvailable.map(cleanWholesaleProduct),
      ...(remWithAvailable !== null && {
        matchingIds,
        remainingProducts: remWithAvailable.map(cleanWholesaleProduct),
        remainingPagination: {
          total: remainingTotalCount,
          page: remPageNum,
          limit: remLimitNum,
          totalPages: Math.ceil(remainingTotalCount / remLimitNum) || 1,
        },
      }),
      facets,
      pagination: {
        total: totalCount,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(totalCount / limitNum) || 1,
      },
    };
  } catch (error) {
    console.warn('Prisma query failed in getWholesaleProducts, using fallback wholesale dataset:', error.message);

    let filtered = [...SAMPLE_WHOLESALE_PRODUCTS];

    if (categoryId) {
      filtered = filtered.filter((p) => p.categoryId === parseInt(categoryId, 10));
    }
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (p) => p.name.toLowerCase().includes(q) || (p.description && p.description.toLowerCase().includes(q))
      );
    }
    if (minPrice) {
      filtered = filtered.filter((p) => p.wholesalePrice >= parseFloat(minPrice));
    }
    if (maxPrice) {
      filtered = filtered.filter((p) => p.wholesalePrice <= parseFloat(maxPrice));
    }
    if (size) {
      filtered = filtered.filter((p) => p.variants.some((v) => v.size.toLowerCase() === size.toLowerCase()));
    }
    if (color) {
      filtered = filtered.filter((p) => p.variants.some((v) => v.color.toLowerCase() === color.toLowerCase()));
    }

    if (sortBy === 'price_asc') {
      filtered.sort((a, b) => a.wholesalePrice - b.wholesalePrice);
    } else if (sortBy === 'price_desc') {
      filtered.sort((a, b) => b.wholesalePrice - a.wholesalePrice);
    } else {
      filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    const totalCount = filtered.length;
    const paginated = filtered.slice(skip, skip + limitNum).map(cleanWholesaleProduct);

    return {
      products: paginated,
      pagination: {
        total: totalCount,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(totalCount / limitNum),
      },
    };
  }
};

/**
 * Get single wholesale product by slug
 */
export const getWholesaleProductBySlug = async (slug) => {
  try {
    const product = await prisma.product.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        categoryId: true,
        category: {
          select: { id: true, name: true, slug: true, isActive: true, showOnWholesale: true },
        },
        basePrice: true,
        retailDiscountPct: true,
        wholesaleDiscountPct: true,
        retailPrice: true,
        wholesalePrice: true,
        moq: true,
        isActive: true,
        showOnRetail: true,
        showOnWholesale: true,
        createdAt: true,
        images: {
          select: { id: true, url: true, isPrimary: true },
          orderBy: { isPrimary: 'desc' },
        },
        variants: {
          select: { id: true, size: true, color: true, stock: true, sku: true },
        },
      },
    });

    if (
      !product ||
      !product.isActive ||
      !product.showOnWholesale ||
      product.category?.isActive === false ||
      product.category?.showOnWholesale === false
    ) {
      const err = new Error('Wholesale product not found');
      err.statusCode = 404;
      throw err;
    }

    const [withAvailable] = await attachAvailableStockToProducts([product]);
    return cleanWholesaleProduct(withAvailable);
  } catch (error) {
    if (error.statusCode === 404) throw error;

    const found = SAMPLE_WHOLESALE_PRODUCTS.find((p) => p.slug === slug);
    if (!found) {
      const err = new Error('Wholesale product not found');
      err.statusCode = 404;
      throw err;
    }
    return cleanWholesaleProduct(found);
  }
};

/**
 * Validate wholesale cart items:
 * - Checks MOQ compliance per product
 * - Checks variant stock availability
 * - Recalculates all prices on the backend
 */
export const validateWholesaleCart = async (items = []) => {
  if (!Array.isArray(items) || items.length === 0) {
    const err = new Error('Wholesale cart items are required');
    err.statusCode = 400;
    throw err;
  }

  const validatedItems = [];
  let subtotal = 0;
  const errors = [];

  for (const item of items) {
    const variantId = parseInt(item.variantId, 10);
    const quantity = parseInt(item.quantity, 10);

    if (!variantId || !quantity || quantity <= 0) {
      errors.push({
        variantId,
        message: 'Invalid item variant or quantity',
      });
      continue;
    }

    // Lookup product & variant
    let product;
    let variant;

    try {
      variant = await prisma.productVariant.findUnique({
        where: { id: variantId },
        include: {
          product: {
            include: { category: true, images: true },
          },
        },
      });
      if (variant) {
        product = variant.product;
      }
    } catch {
      // Fallback lookup
    }

    if (!variant || !product) {
      // Look up in fallback dataset
      for (const p of SAMPLE_WHOLESALE_PRODUCTS) {
        const v = p.variants.find((vItem) => vItem.id === variantId);
        if (v) {
          product = p;
          variant = v;
          break;
        }
      }
    }

    if (!variant || !product || !product.isActive) {
      errors.push({
        variantId,
        message: `Variant ID ${variantId} is no longer available.`,
      });
      continue;
    }

    const moq = parseInt(product.moq, 10) || 1;
    const unitPrice = Number(product.wholesalePrice);
    const availableStock = variant.stock;

    // Rule 1: Validate Minimum Order Quantity (MOQ)
    if (quantity < moq) {
      errors.push({
        variantId,
        productId: product.id,
        productName: product.name,
        moq,
        quantity,
        message: `Product "${product.name}" requires a minimum order quantity (MOQ) of ${moq} units. You requested ${quantity}.`,
      });
      continue;
    }

    // Rule 2: Validate available stock
    if (quantity > availableStock) {
      errors.push({
        variantId,
        productId: product.id,
        productName: product.name,
        availableStock,
        quantity,
        message: `Insufficient stock for "${product.name}" (${variant.size} / ${variant.color}). Available: ${availableStock}, Requested: ${quantity}.`,
      });
      continue;
    }

    const itemTotal = unitPrice * quantity;
    subtotal += itemTotal;

    validatedItems.push({
      productId: product.id,
      variantId: variant.id,
      name: product.name,
      slug: product.slug,
      size: variant.size,
      color: variant.color,
      moq,
      availableStock,
      unitPrice,
      quantity,
      itemTotal,
      imageUrl: product.images?.[0]?.url || '',
    });
  }

  return {
    isValid: errors.length === 0,
    errors,
    items: validatedItems,
    itemCount: validatedItems.reduce((acc, i) => acc + i.quantity, 0),
    subtotal,
  };
};

/**
 * ── ADMIN PRODUCT MANAGEMENT ──────────────────────────────────────────
 */

const slugifyText = (text) =>
  text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-');

let fallbackAdminProducts = SAMPLE_RETAIL_PRODUCTS.map((p) => ({
  ...p,
  wholesalePrice: p.wholesalePrice || Math.round(p.retailPrice * 0.6),
}));

/**
 * Admin: List all products with search, category filtering, status, and variant stock summary
 */
export const getAdminProducts = async ({
  search,
  categoryId,
  status,
  page = 1,
  limit = 10,
} = {}) => {
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  try {
    const where = {};
    if (search && search.trim()) {
      where.OR = [
        { name: { contains: search.trim(), mode: 'insensitive' } },
        { description: { contains: search.trim(), mode: 'insensitive' } },
      ];
    }
    if (categoryId) where.categoryId = parseInt(categoryId, 10);
    if (status === 'ACTIVE') where.isActive = true;
    if (status === 'INACTIVE') where.isActive = false;

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          category: {
            select: {
              id: true,
              name: true,
              slug: true,
              showOnRetail: true,
              showOnWholesale: true,
            },
          },
          images: { select: { id: true, url: true, isPrimary: true } },
          variants: { select: { id: true, size: true, color: true, stock: true, sku: true } },
        },
      }),
      prisma.product.count({ where }),
    ]);

    return {
      products: products.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        description: p.description,
        categoryId: p.categoryId,
        category: p.category,
        basePrice: Number(p.basePrice ?? p.retailPrice),
        retailDiscountPct: Number(p.retailDiscountPct || 0),
        wholesaleDiscountPct: Number(p.wholesaleDiscountPct || 0),
        retailPrice: Number(p.retailPrice),
        wholesalePrice: Number(p.wholesalePrice),
        moq: p.moq,
        isActive: p.isActive,
        showOnRetail: p.showOnRetail !== false,
        showOnWholesale: p.showOnWholesale !== false,
        isFeatured: Boolean(p.isFeatured),
        isNewArrival: Boolean(p.isNewArrival),
        isBestSeller: Boolean(p.isBestSeller),
        ...serializePreOrderFields(p),
        details: p.details,
        internalNotes: p.internalNotes,
        images: p.images,
        variants: p.variants,
        totalStock: p.variants.reduce((sum, v) => sum + (v.stock || 0), 0),
        createdAt: p.createdAt,
      })),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  } catch (err) {
    let list = [...fallbackAdminProducts];
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q));
    }
    if (categoryId) list = list.filter((p) => p.categoryId === parseInt(categoryId, 10));
    if (status === 'ACTIVE') list = list.filter((p) => p.isActive);
    if (status === 'INACTIVE') list = list.filter((p) => !p.isActive);

    const total = list.length;
    const paginated = list.slice(skip, skip + limitNum);

    return {
      products: paginated.map((p) => ({
        ...p,
        totalStock: p.variants?.reduce((sum, v) => sum + (v.stock || 0), 0) || 0,
      })),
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
 * Admin: Get single product by ID with all variants and images
 */
export const getAdminProductById = async (id) => {
  const productId = parseInt(id, 10);
  if (isNaN(productId)) {
    const err = new Error('Invalid product ID');
    err.statusCode = 400;
    throw err;
  }

  try {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: {
        category: true,
        images: true,
        variants: true,
      },
    });

    if (!product) {
      const err = new Error('Product not found');
      err.statusCode = 404;
      throw err;
    }

    return {
      ...product,
      ...serializePreOrderFields(product),
      basePrice: Number(product.basePrice ?? product.retailPrice),
      retailDiscountPct: Number(product.retailDiscountPct || 0),
      wholesaleDiscountPct: Number(product.wholesaleDiscountPct || 0),
      retailPrice: Number(product.retailPrice),
      wholesalePrice: Number(product.wholesalePrice),
      totalStock: product.variants.reduce((sum, v) => sum + (v.stock || 0), 0),
    };
  } catch (err) {
    if (err.statusCode === 404) throw err;
    const prod = fallbackAdminProducts.find((p) => p.id === productId);
    if (!prod) {
      const err404 = new Error('Product not found');
      err404.statusCode = 404;
      throw err404;
    }
    return {
      ...prod,
      totalStock: prod.variants?.reduce((sum, v) => sum + (v.stock || 0), 0) || 0,
    };
  }
};

const roundMoney = (val) => Math.round(Number(val) * 100) / 100;

const computeProductPricing = (data, existing = null) => {
  const hasBase =
    data.basePrice !== undefined && data.basePrice !== null && data.basePrice !== '';
  const hasRetailDisc = data.retailDiscountPct !== undefined && data.retailDiscountPct !== '';
  const hasWholesaleDisc =
    data.wholesaleDiscountPct !== undefined && data.wholesaleDiscountPct !== '';

  const rDisc = hasRetailDisc
    ? parseFloat(data.retailDiscountPct)
    : existing
    ? Number(existing.retailDiscountPct || 0)
    : 0;
  const wDisc = hasWholesaleDisc
    ? parseFloat(data.wholesaleDiscountPct)
    : existing
    ? Number(existing.wholesaleDiscountPct || 0)
    : 0;

  if (Number.isNaN(rDisc) || rDisc < 0 || rDisc > 100) {
    const err = new Error('Retail discount percentage must be between 0 and 100.');
    err.statusCode = 400;
    throw err;
  }
  if (Number.isNaN(wDisc) || wDisc < 0 || wDisc > 100) {
    const err = new Error('Wholesale discount percentage must be between 0 and 100.');
    err.statusCode = 400;
    throw err;
  }

  if (hasBase || (existing && (hasRetailDisc || hasWholesaleDisc))) {
    const base = hasBase
      ? parseFloat(data.basePrice)
      : Number(existing.basePrice ?? existing.retailPrice);
    if (Number.isNaN(base) || base <= 0) {
      const err = new Error('Base price must be greater than 0.');
      err.statusCode = 400;
      throw err;
    }
    return {
      basePrice: roundMoney(base),
      retailDiscountPct: roundMoney(rDisc),
      wholesaleDiscountPct: roundMoney(wDisc),
      retailPrice: roundMoney(base * (1 - rDisc / 100)),
      wholesalePrice: roundMoney(base * (1 - wDisc / 100)),
    };
  }

  const rPrice =
    data.retailPrice !== undefined
      ? parseFloat(data.retailPrice)
      : existing
      ? Number(existing.retailPrice)
      : NaN;
  const wPrice =
    data.wholesalePrice !== undefined
      ? parseFloat(data.wholesalePrice)
      : existing
      ? Number(existing.wholesalePrice)
      : NaN;

  if (Number.isNaN(rPrice) || rPrice <= 0 || Number.isNaN(wPrice) || wPrice <= 0) {
    const err = new Error('Valid positive retail and wholesale prices are required.');
    err.statusCode = 400;
    throw err;
  }

  return {
    basePrice: existing ? Number(existing.basePrice ?? rPrice) : roundMoney(rPrice),
    retailDiscountPct: roundMoney(rDisc),
    wholesaleDiscountPct: roundMoney(wDisc),
    retailPrice: roundMoney(rPrice),
    wholesalePrice: roundMoney(wPrice),
  };
};

export const normalizeProductImagesInput = (images = []) => {
  const valid = (Array.isArray(images) ? images : [])
    .filter((img) => img && typeof img.url === 'string' && img.url.trim().length > 0)
    .map((img) => ({
      url: img.url.trim(),
      isPrimary: Boolean(img.isPrimary),
    }));
  if (valid.length === 0) return [];
  const primaryIdx = valid.findIndex((i) => i.isPrimary);
  const targetIdx = primaryIdx >= 0 ? primaryIdx : 0;
  return valid.map((img, idx) => ({
    url: img.url,
    isPrimary: idx === targetIdx,
  }));
};

export const buildProductImageCreateInput = (images) => ({
  create: normalizeProductImagesInput(images),
});

export const replaceProductImages = async (tx, productId, images) => {
  if (!Array.isArray(images)) return;

  const normalizedImages = normalizeProductImagesInput(images);
  await tx.productImage.deleteMany({ where: { productId } });
  if (normalizedImages.length > 0) {
    await tx.productImage.createMany({
      data: normalizedImages.map((image) => ({
        productId,
        url: image.url,
        isPrimary: image.isPrimary,
      })),
    });
  }
};

const normalizeVariantsInput = (variants = []) => {
  const seen = new Map();
  for (const v of Array.isArray(variants) ? variants : []) {
    const size = (v.size || 'Free Size').trim();
    const color = (v.color || 'Standard').trim();
    const key = `${size.toLowerCase()}::${color.toLowerCase()}`;
    const stock = Math.max(0, parseInt(v.stock, 10) || 0);
    const sku = v.sku && String(v.sku).trim() ? String(v.sku).trim() : null;
    seen.set(key, { id: v.id ? parseInt(v.id, 10) : undefined, size, color, stock, sku });
  }
  return Array.from(seen.values());
};

/**
 * Admin: Create a new product with images and variants
 */
export const createProduct = async (data) => {
  const {
    name,
    description,
    categoryId,
    moq = 1,
    isActive = true,
    showOnRetail,
    showOnWholesale,
    isFeatured = false,
    isNewArrival = false,
    isBestSeller = false,
    details = null,
    internalNotes = null,
    images = [],
    variants = [],
  } = data;

  if (!name || !String(name).trim() || !categoryId) {
    const err = new Error('Product name and category are required.');
    err.statusCode = 400;
    throw err;
  }

  const parsedShowOnRetail = parseCategoryVisibility(showOnRetail, 'showOnRetail', true);
  const parsedShowOnWholesale = parseCategoryVisibility(showOnWholesale, 'showOnWholesale', true);
  assertAtLeastOneStorefront(parsedShowOnRetail, parsedShowOnWholesale, 'product');

  const pricing = computeProductPricing(data);
  const preOrderData = parsePreOrderFields(data);
  const normalizedVariants = normalizeVariantsInput(variants);
  const slug = data.slug
    ? slugifyText(data.slug)
    : `${slugifyText(name)}-${Date.now().toString().slice(-4)}`;

  try {
    const product = await prisma.product.create({
      data: {
        name: String(name).trim(),
        slug,
        description: description || null,
        categoryId: parseInt(categoryId, 10),
        basePrice: pricing.basePrice,
        retailDiscountPct: pricing.retailDiscountPct,
        wholesaleDiscountPct: pricing.wholesaleDiscountPct,
        retailPrice: pricing.retailPrice,
        wholesalePrice: pricing.wholesalePrice,
        moq: Math.max(1, parseInt(moq, 10) || 1),
        isActive: Boolean(isActive),
        showOnRetail: parsedShowOnRetail,
        showOnWholesale: parsedShowOnWholesale,
        isFeatured: Boolean(isFeatured),
        isNewArrival: Boolean(isNewArrival),
        isBestSeller: Boolean(isBestSeller),
        ...preOrderData,
        details: details && typeof details === 'object' ? details : undefined,
        internalNotes: internalNotes ? String(internalNotes) : null,
        images: buildProductImageCreateInput(images),
        variants: {
          create: normalizedVariants.map(({ size, color, stock, sku }) => ({
            size,
            color,
            stock,
            sku,
          })),
        },
      },
      include: {
        images: { orderBy: { isPrimary: 'desc' } },
        variants: true,
        category: true,
      },
    });

    return {
      ...product,
      ...serializePreOrderFields(product),
      basePrice: Number(product.basePrice ?? product.retailPrice),
      retailDiscountPct: Number(product.retailDiscountPct || 0),
      wholesaleDiscountPct: Number(product.wholesaleDiscountPct || 0),
      retailPrice: Number(product.retailPrice),
      wholesalePrice: Number(product.wholesalePrice),
      totalStock: product.variants.reduce((sum, v) => sum + (v.stock || 0), 0),
    };
  } catch (err) {
    if (err.statusCode) throw err;
    if (err.code === 'P2002') {
      const dupErr = new Error('A product with a duplicate slug or variant SKU already exists.');
      dupErr.statusCode = 409;
      throw dupErr;
    }
    if (err.code === 'P2003') {
      const fkErr = new Error('Selected category does not exist.');
      fkErr.statusCode = 400;
      throw fkErr;
    }
    throw err;
  }
};

/**
 * Admin: Update product details, pricing, discounts, images, and variants atomically
 */
export const updateProduct = async (id, data) => {
  const productId = parseInt(id, 10);
  if (isNaN(productId)) {
    const err = new Error('Invalid product ID');
    err.statusCode = 400;
    throw err;
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id: productId },
        include: {
          images: true,
          variants: {
            include: {
              _count: { select: { orderItems: true, adjustments: true } },
            },
          },
        },
      });

      if (!existing) {
        const err = new Error('Product not found');
        err.statusCode = 404;
        throw err;
      }

      const pricing = computeProductPricing(data, existing);
      const updatePayload = {
        basePrice: pricing.basePrice,
        retailDiscountPct: pricing.retailDiscountPct,
        wholesaleDiscountPct: pricing.wholesaleDiscountPct,
        retailPrice: pricing.retailPrice,
        wholesalePrice: pricing.wholesalePrice,
      };
      if (data.name !== undefined && String(data.name).trim()) {
        updatePayload.name = String(data.name).trim();
      }
      if (data.description !== undefined) updatePayload.description = data.description;
      if (data.categoryId) updatePayload.categoryId = parseInt(data.categoryId, 10);
      if (data.moq !== undefined) updatePayload.moq = Math.max(1, parseInt(data.moq, 10) || 1);
      if (data.isActive !== undefined) updatePayload.isActive = Boolean(data.isActive);
      const nextShowOnRetail =
        data.showOnRetail !== undefined
          ? parseCategoryVisibility(data.showOnRetail, 'showOnRetail')
          : existing.showOnRetail;
      const nextShowOnWholesale =
        data.showOnWholesale !== undefined
          ? parseCategoryVisibility(data.showOnWholesale, 'showOnWholesale')
          : existing.showOnWholesale;
      if (data.showOnRetail !== undefined || data.showOnWholesale !== undefined) {
        assertAtLeastOneStorefront(nextShowOnRetail, nextShowOnWholesale, 'product');
        updatePayload.showOnRetail = nextShowOnRetail;
        updatePayload.showOnWholesale = nextShowOnWholesale;
      }
      if (data.isFeatured !== undefined) updatePayload.isFeatured = Boolean(data.isFeatured);
      if (data.isNewArrival !== undefined) updatePayload.isNewArrival = Boolean(data.isNewArrival);
      if (data.isBestSeller !== undefined) updatePayload.isBestSeller = Boolean(data.isBestSeller);
      if (
        data.isPreOrder !== undefined ||
        data.preOrderEnabled !== undefined ||
        data.preOrderExpectedArrival !== undefined ||
        data.preOrderEstimatedDelivery !== undefined ||
        data.preOrderQuantityLimit !== undefined ||
        data.preOrderDescription !== undefined ||
        data.preOrderStartDate !== undefined ||
        data.preOrderEndDate !== undefined
      ) {
        Object.assign(updatePayload, parsePreOrderFields(data, existing));
      }
      if (data.details !== undefined) updatePayload.details = data.details;
      if (data.internalNotes !== undefined) updatePayload.internalNotes = data.internalNotes ? String(data.internalNotes) : null;

      await tx.product.update({
        where: { id: productId },
        data: updatePayload,
      });

      // Replace images cleanly if provided
      await replaceProductImages(tx, productId, data.images);

      // Safely sync variants if provided (never delete variants referenced by historical orders)
      if (Array.isArray(data.variants)) {
        const incoming = normalizeVariantsInput(data.variants);
        const existingByKey = new Map(
          existing.variants.map((v) => [`${v.size.toLowerCase()}::${v.color.toLowerCase()}`, v])
        );
        const retainedIds = new Set();

        for (const v of incoming) {
          const key = `${v.size.toLowerCase()}::${v.color.toLowerCase()}`;
          const match =
            existingByKey.get(key) ||
            (v.id ? existing.variants.find((ev) => ev.id === v.id) : null);

          if (match) {
            retainedIds.add(match.id);
            await tx.productVariant.update({
              where: { id: match.id },
              data: {
                size: v.size,
                color: v.color,
                stock: v.stock,
                sku: v.sku,
              },
            });
          } else {
            const created = await tx.productVariant.create({
              data: {
                productId,
                size: v.size,
                color: v.color,
                stock: v.stock,
                sku: v.sku,
              },
            });
            retainedIds.add(created.id);
          }
        }

        // Remove or zero-out unretained variants safely
        for (const oldVar of existing.variants) {
          if (!retainedIds.has(oldVar.id)) {
            const hasHistory =
              (oldVar._count?.orderItems || 0) > 0 ||
              (oldVar._count?.adjustments || 0) > 0;
            if (hasHistory) {
              await tx.productVariant.update({
                where: { id: oldVar.id },
                data: { stock: 0 },
              });
            } else {
              await tx.productVariant.delete({ where: { id: oldVar.id } });
            }
          }
        }
      }

      return tx.product.findUnique({
        where: { id: productId },
        include: {
          images: { orderBy: { isPrimary: 'desc' } },
          variants: true,
          category: true,
        },
      });
    });

    return {
      ...updated,
      basePrice: Number(updated.basePrice ?? updated.retailPrice),
      retailDiscountPct: Number(updated.retailDiscountPct || 0),
      wholesaleDiscountPct: Number(updated.wholesaleDiscountPct || 0),
      retailPrice: Number(updated.retailPrice),
      wholesalePrice: Number(updated.wholesalePrice),
      totalStock: updated.variants.reduce((sum, v) => sum + (v.stock || 0), 0),
    };
  } catch (err) {
    if (err.statusCode) throw err;
    if (err.code === 'P2002') {
      const dupErr = new Error('Duplicate variant size/color or SKU conflict.');
      dupErr.statusCode = 409;
      throw dupErr;
    }
    throw err;
  }
};

/**
 * Admin: Delete product
 */
export const deleteProduct = async (id) => {
  const productId = parseInt(id, 10);
  if (isNaN(productId) || productId <= 0) {
    const err = new Error('Invalid product ID');
    err.statusCode = 400;
    throw err;
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id: productId },
        select: {
          id: true,
          name: true,
          variants: { select: { id: true } },
        },
      });

      if (!existing) {
        const err = new Error('Product not found');
        err.statusCode = 404;
        throw err;
      }

      const variantIds = existing.variants.map((v) => v.id);
      const itemWhere =
        variantIds.length > 0
          ? { OR: [{ productId }, { variantId: { in: variantIds } }] }
          : { productId };

      // 1. Preserve historical orders & financial records by detaching OrderItem links.
      //    OrderItem already stores productName, variantSize, variantColor, unitPrice & subtotal snapshots.
      const detachedOrders = await tx.orderItem.updateMany({
        where: itemWhere,
        data: { productId: null, variantId: null },
      });

      // 2. Explicitly remove non-financial dependent records inside the transaction
      //    so deletion succeeds safely even if any live PostgreSQL FK lacks ON DELETE CASCADE.
      await Promise.all([
        tx.cartItem.deleteMany({ where: itemWhere }),
        tx.stockReservation.deleteMany({ where: itemWhere }),
        tx.wishlistItem.deleteMany({ where: { productId } }),
        tx.review.deleteMany({ where: { productId } }),
        tx.productImage.deleteMany({ where: { productId } }),
        variantIds.length > 0
          ? tx.inventoryAdjustment.deleteMany({ where: { variantId: { in: variantIds } } })
          : Promise.resolve(),
      ]);

      // 3. Delete variants, then the product itself
      if (variantIds.length > 0) {
        await tx.productVariant.deleteMany({ where: { productId } });
      }
      await tx.product.delete({ where: { id: productId } });

      return {
        success: true,
        preservedOrderItems: detachedOrders.count,
        message:
          detachedOrders.count > 0
            ? `Product "${existing.name}" deleted. ${detachedOrders.count} historical order item(s) were preserved safely.`
            : `Product "${existing.name}" deleted successfully.`,
      };
    });
  } catch (err) {
    if (err.statusCode) throw err;
    if (err.code === 'P2025') {
      const err404 = new Error('Product not found');
      err404.statusCode = 404;
      throw err404;
    }
    if (err.code === 'P2003') {
      const refField = err.meta?.field_name || err.meta?.constraint || '';
      const fkErr = new Error(
        refField
          ? `Cannot delete this product because it is still referenced by "${refField}".`
          : 'Cannot delete this product because it is still referenced by related records.'
      );
      fkErr.statusCode = 409;
      throw fkErr;
    }
    throw err;
  }
};

