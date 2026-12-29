// frontend/src/services/storefrontService.js
import api from './api.js';
import { fetchWithCache, getCachedData } from '../utils/apiCache.js';

export const getStorefrontConfig = ({ force = false } = {}) =>
  fetchWithCache(
    '/storefront/config',
    () => api.get('/storefront/config').then((r) => r.data),
    { freshMs: 2 * 60 * 1000, force }
  );
export const getCachedStorefrontConfig = () => getCachedData('/storefront/config');

export const getPublicFooterLinks = (storefront = 'RETAIL') => {
  const key = `/storefront/footer-links?storefront=${encodeURIComponent(storefront)}`;
  return fetchWithCache(
    key,
    () => api.get('/storefront/footer-links', { params: { storefront } }).then((r) => r.data),
    { freshMs: 2 * 60 * 1000 }
  );
};
export const getPublicPageContent = (slug) =>
  api.get(`/storefront/pages/${encodeURIComponent(slug)}`).then((r) => r.data);
export const subscribeNewsletter = (email) =>
  api.post('/storefront/newsletter/subscribe', { email }).then((r) => r.data);

// Reviews
export const getProductReviews = (productId, params = {}) =>
  api.get(`/reviews/product/${productId}`, { params }).then((r) => r.data);
export const uploadReviewImages = (files) => {
  const fd = new FormData();
  files.forEach((f) => fd.append('images', f));
  return api.post('/reviews/uploads', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
};
export const createReview = (payload) => api.post('/reviews', payload).then((r) => r.data);
export const updateReview = (id, payload) => api.patch(`/reviews/${id}`, payload).then((r) => r.data);
export const deleteReview = (id) => api.delete(`/reviews/${id}`).then((r) => r.data);
export const markReviewHelpful = (id) => api.post(`/reviews/${id}/helpful`).then((r) => r.data);
export const getMyReviews = () => api.get('/reviews/my').then((r) => r.data);

// Wishlist
export const getWishlist = () => api.get('/wishlist').then((r) => r.data);
export const addWishlistItem = (productId) => api.post('/wishlist', { productId }).then((r) => r.data);
export const mergeWishlist = (productIds) => api.post('/wishlist/merge', { productIds }).then((r) => r.data);
export const removeWishlistItem = (productId) => api.delete(`/wishlist/${productId}`).then((r) => r.data);

// Addresses
export const getAddresses = () => api.get('/auth/addresses').then((r) => r.data);
export const createAddress = (payload) => api.post('/auth/addresses', payload).then((r) => r.data);
export const updateAddress = (id, payload) => api.patch(`/auth/addresses/${id}`, payload).then((r) => r.data);
export const deleteAddress = (id) => api.delete(`/auth/addresses/${id}`).then((r) => r.data);

// Track Order (guest-safe)
export const trackOrder = (orderId, contact) =>
  api.post('/orders/track', { orderId, contact }).then((r) => r.data);

// Return / Exchange Requests
export const uploadReturnImages = (files) => {
  const fd = new FormData();
  files.forEach((f) => fd.append('images', f));
  return api.post('/returns/uploads', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
};
export const createReturnRequest = (payload) => api.post('/returns', payload).then((r) => r.data);
export const getMyReturns = () => api.get('/returns/my').then((r) => r.data);

// Support Tickets
export const createSupportTicket = (payload) => api.post('/support', payload).then((r) => r.data);
export const getMySupportTickets = () => api.get('/support/my').then((r) => r.data);
