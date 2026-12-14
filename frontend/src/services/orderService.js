// frontend/src/services/orderService.js
// Customer Order & Checkout API client.

import api from './api.js';

/**
 * Place a new retail or wholesale order
 */
export const placeOrder = async (orderData) => {
  const response = await api.post('/orders', orderData);
  return response.data;
};

/**
 * Validate a coupon code against the backend before placing an order
 */
export const validateCoupon = async ({ code, orderType, subtotal }) => {
  const response = await api.post('/orders/validate-coupon', {
    code,
    orderType,
    subtotal,
  });
  return response.data;
};

/**
 * Fetch active coupons available to the authenticated customer and applied coupons
 */
export const getAvailableCoupons = async () => {
  const response = await api.get('/orders/available-coupons');
  return response.data;
};

/**
 * Fetch customer's own order history
 */
export const getMyOrders = async (params = {}) => {
  const response = await api.get('/orders/my-orders', { params });
  return response.data;
};

/**
 * Fetch a single order's details
 */
export const getMyOrderById = async (id) => {
  const response = await api.get(`/orders/my-orders/${id}`);
  return response.data;
};

/**
 * Fetch normalized courier tracking for an authenticated Retail or Wholesale order
 */
export const getOrderTracking = async (id) => {
  const response = await api.get(`/orders/${id}/tracking`);
  return response.data;
};
