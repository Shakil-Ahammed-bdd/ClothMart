// frontend/src/features/retail/services/retailService.js
// Frontend service for fetching retail products and categories with SWR caching & request deduplication.

import api from '../../../services/api.js';
import {
  buildCacheKey,
  fetchWithCache,
  getCachedData,
  invalidateCache,
} from '../../../utils/apiCache.js';

const PRODUCTS_FRESH_MS = 30 * 1000;   // 30s fresh for product listings/details
const CATEGORIES_FRESH_MS = 2 * 60 * 1000; // 2m fresh for categories

/**
 * Fetch retail products with optional search, filters, sorting, and pagination
 */
export const getRetailProducts = (params = {}, { force = false } = {}) => {
  const key = buildCacheKey('/products/retail', params);
  return fetchWithCache(
    key,
    () => api.get('/products/retail', { params }).then((r) => r.data),
    { freshMs: PRODUCTS_FRESH_MS, force }
  );
};

export const getCachedRetailProducts = (params = {}) =>
  getCachedData(buildCacheKey('/products/retail', params));

/**
 * Fetch details of a single retail product by its slug
 */
export const getRetailProductBySlug = (slug, { force = false } = {}) => {
  const key = `/products/retail/${slug}`;
  return fetchWithCache(
    key,
    () => api.get(`/products/retail/${slug}`).then((r) => r.data),
    { freshMs: PRODUCTS_FRESH_MS, force }
  );
};

export const getCachedRetailProductBySlug = (slug) =>
  getCachedData(`/products/retail/${slug}`);

/**
 * Fetch active categories (deduplicated across Navbar, Homepage, and Shop pages)
 */
export const getCategories = ({ force = false } = {}) =>
  fetchWithCache(
    '/categories',
    () => api.get('/categories').then((r) => r.data),
    { freshMs: CATEGORIES_FRESH_MS, force }
  );

export const getCachedCategories = () => getCachedData('/categories');

/**
 * Fetch single active category by slug for category landing page
 */
export const getCategoryBySlug = (slug, { force = false } = {}) => {
  const key = `/categories/${encodeURIComponent(slug)}`;
  return fetchWithCache(
    key,
    () => api.get(`/categories/${encodeURIComponent(slug)}`).then((r) => r.data),
    { freshMs: CATEGORIES_FRESH_MS, force }
  );
};

export const getCachedCategoryBySlug = (slug) =>
  getCachedData(`/categories/${encodeURIComponent(slug)}`);

/**
 * Prefetch category metadata + first page of products on link hover/focus
 */
export const prefetchCategory = (slug) => {
  if (!slug) return;
  getCategoryBySlug(slug)
    .then((res) => {
      const catId = res?.data?.id;
      if (catId) {
        getRetailProducts({ categoryId: catId, sort: 'newest', page: 1, limit: 20 }).catch(() => {});
      }
    })
    .catch(() => {});
};

/**
 * Prefetch single retail product details on card hover/focus
 */
export const prefetchRetailProduct = (slug) => {
  if (!slug) return;
  getRetailProductBySlug(slug).catch(() => {});
};

export const invalidateRetailCaches = () => {
  invalidateCache('/products/retail');
  invalidateCache('/categories');
};
