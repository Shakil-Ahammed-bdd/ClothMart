// frontend/src/features/retail/services/retailService.js
// Frontend service for fetching retail products and categories.

import api from '../../../services/api.js';

/**
 * Fetch retail products with optional search, filters, sorting, and pagination
 */
export const getRetailProducts = async (params = {}) => {
  const response = await api.get('/products/retail', { params });
  return response.data;
};

/**
 * Fetch details of a single retail product by its slug
 */
export const getRetailProductBySlug = async (slug) => {
  const response = await api.get(`/products/retail/${slug}`);
  return response.data;
};

/**
 * Fetch active categories
 */
export const getCategories = async () => {
  const response = await api.get('/categories');
  return response.data;
};

/**
 * Fetch single active category by slug for category landing page
 */
export const getCategoryBySlug = async (slug) => {
  const response = await api.get(`/categories/${encodeURIComponent(slug)}`);
  return response.data;
};
