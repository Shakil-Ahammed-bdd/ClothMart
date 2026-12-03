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
