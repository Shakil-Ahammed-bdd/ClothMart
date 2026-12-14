// frontend/src/features/admin/services/adminService.js
// API client for all ClothMart administrator operations.

import api from '../../../services/api.js';

// ── 1. Dashboard Metrics ──────────────────────────────────────
export const getDashboardStats = async () => {
  const response = await api.get('/admin/dashboard-stats');
  return response.data;
};

// ── 2. Products Management ─────────────────────────────────────
export const getAdminProducts = async (params = {}) => {
  const response = await api.get('/admin/products', { params });
  return response.data;
};

export const getAdminProductById = async (id) => {
  const response = await api.get(`/admin/products/${id}`);
  return response.data;
};

export const createProduct = async (data) => {
  const response = await api.post('/admin/products', data);
  return response.data;
};

export const uploadProductImages = async (files, onUploadProgress) => {
  const formData = new FormData();
  Array.from(files).forEach((file) => {
    formData.append('images', file);
  });
  const response = await api.post('/admin/uploads/products', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress,
  });
  return response.data;
};

export const uploadCategoryImage = async (file, onUploadProgress) => {
  const formData = new FormData();
  formData.append('image', file);
  const response = await api.post('/admin/uploads/categories', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress,
  });
  return response.data;
};

export const uploadBannerImage = async (file, onUploadProgress) => {
  const formData = new FormData();
  formData.append('image', file);
  const response = await api.post('/admin/uploads/banners', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress,
  });
  return response.data;
};

export const getAdminBanners = async (portal) => {
  const response = await api.get('/admin/banners', { params: portal ? { portal } : {} });
  return response.data;
};

export const createAdminBanner = async (data) => {
  const response = await api.post('/admin/banners', data);
  return response.data;
};

export const updateAdminBanner = async (id, data) => {
  const response = await api.put(`/admin/banners/${id}`, data);
  return response.data;
};

export const reorderAdminBanners = async (portal, orderedIds) => {
  const response = await api.patch('/admin/banners/reorder', { portal, orderedIds });
  return response.data;
};

export const deleteAdminBanner = async (id) => {
  const response = await api.delete(`/admin/banners/${id}`);
  return response.data;
};

export const updateProduct = async (id, data) => {
  const response = await api.put(`/admin/products/${id}`, data);
  return response.data;
};

export const deleteProduct = async (id) => {
  const response = await api.delete(`/admin/products/${id}`);
  return response.data;
};

// ── 3. Categories Management ──────────────────────────────────
export const getAdminCategories = async (params = {}) => {
  const response = await api.get('/admin/categories', { params });
  return response.data;
};

export const createCategory = async (data) => {
  const response = await api.post('/admin/categories', data);
  return response.data;
};

export const updateCategory = async (id, data) => {
  const response = await api.put(`/admin/categories/${id}`, data);
  return response.data;
};

export const deleteCategory = async (id) => {
  const response = await api.delete(`/admin/categories/${id}`);
  return response.data;
};

// ── 4. Customer Management ────────────────────────────────────
export const getCustomers = async (params = {}) => {
  const response = await api.get('/admin/customers', { params });
  return response.data;
};

export const getCustomerById = async (id) => {
  const response = await api.get(`/admin/customers/${id}`);
  return response.data;
};

export const updateCustomerProfile = async (id, data) => {
  const response = await api.patch(`/admin/customers/${id}`, data);
  return response.data;
};

export const toggleUserStatus = async (id) => {
  const response = await api.patch(`/admin/customers/${id}/status`);
  return response.data;
};

// ── 5. Wholesale Customers & Applications ─────────────────────
export const getWholesaleCustomers = async (params = {}) => {
  const response = await api.get('/admin/wholesale-customers', { params });
  return response.data;
};

export const revokeWholesaleAccess = async (id, reason) => {
  const response = await api.patch(`/admin/wholesale-customers/${id}/revoke`, { reason });
  return response.data;
};

export const getWholesaleApplications = async (params = {}) => {
  const response = await api.get('/admin/wholesale-applications', { params });
  return response.data;
};

export const approveWholesaleApplication = async (id) => {
  const response = await api.patch(`/admin/wholesale-applications/${id}/approve`);
  return response.data;
};

export const rejectWholesaleApplication = async (id, reason) => {
  const response = await api.patch(`/admin/wholesale-applications/${id}/reject`, { reason });
  return response.data;
};

// ── 6. Admin Management ───────────────────────────────────────
export const getAdmins = async () => {
  const response = await api.get('/admin/admins');
  return response.data;
};

export const createAdminUser = async (data) => {
  const response = await api.post('/admin/admins', data);
  return response.data;
};

export const toggleAdminStatus = async (id) => {
  const response = await api.patch(`/admin/admins/${id}/status`);
  return response.data;
};

// ── 7. Orders Management ──────────────────────────────────────
export const getAdminOrders = async (params = {}) => {
  const response = await api.get('/admin/orders', { params });
  return response.data;
};

export const getAdminOrderById = async (id) => {
  const response = await api.get(`/admin/orders/${id}`);
  return response.data;
};

export const updateOrderStatus = async (id, status, notes = '') => {
  const response = await api.patch(`/admin/orders/${id}/status`, { status, notes });
  return response.data;
};

export const updateOrderDelivery = async (id, data) => {
  const response = await api.patch(`/admin/orders/${id}/delivery`, data);
  return response.data;
};

// ── 8. Inventory Management ───────────────────────────────────
export const getInventory = async (params = {}) => {
  const response = await api.get('/admin/inventory', { params });
  return response.data;
};

export const adjustStock = async (data) => {
  const response = await api.post('/admin/inventory/adjust', data);
  return response.data;
};

export const getAdjustmentHistory = async (params = {}) => {
  const response = await api.get('/admin/inventory/history', { params });
  return response.data;
};

// ── 9. Analytics & Reports ────────────────────────────────────
export const getAnalyticsOverview = async (params = {}) => {
  const response = await api.get('/admin/analytics/overview', { params });
  return response.data;
};

export const downloadReportCSV = async (reportType, params = {}) => {
  const response = await api.get(`/admin/analytics/export/${reportType}`, {
    params,
    responseType: 'blob',
  });
  
  const blob = new Blob([response.data], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `clothmart-${reportType}-report-${Date.now()}.csv`;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
};

// ── 10. Store Settings ────────────────────────────────────────
export const getStoreSettings = async () => {
  const response = await api.get('/admin/settings');
  return response.data;
};

export const updateStoreSettings = async (data) => {
  const response = await api.put('/admin/settings', data);
  return response.data;
};

// ── 9. Profile & Password ─────────────────────────────────────
export const updateAdminProfile = async (data) => {
  const response = await api.put('/auth/profile', data);
  return response.data;
};

export const changeAdminPassword = async (data) => {
  const response = await api.put('/auth/change-password', data);
  return response.data;
};

// ── 10. Courier Integration & Shipments ───────────────────────
export const getCourierSettings = async () => {
  const response = await api.get('/admin/courier/settings');
  return response.data;
};

export const updateCourierSettings = async (provider, payload) => {
  const response = await api.put(`/admin/courier/settings/${provider}`, payload);
  return response.data;
};

export const testCourierConnection = async (provider) => {
  const response = await api.post(`/admin/courier/settings/${provider}/test`);
  return response.data;
};

export const getOrderShipments = async (orderId) => {
  const response = await api.get(`/admin/orders/${orderId}/shipments`);
  return response.data;
};

export const createOrderShipment = async (orderId, payload) => {
  const response = await api.post(`/admin/orders/${orderId}/shipments`, payload);
  return response.data;
};

export const syncShipmentStatus = async (shipmentId) => {
  const response = await api.post(`/admin/shipments/${shipmentId}/sync`);
  return response.data;
};
