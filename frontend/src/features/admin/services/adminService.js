// frontend/src/features/admin/services/adminService.js
// API client for all ClothMart administrator operations.

import api from '../../../services/api.js';
import { uploadSignedFileToCloudinary } from './cloudinaryUpload.js';

const ALLOWED_UPLOAD_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_UPLOAD_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;

const normalizeUploadFiles = (input, context) => {
  if (Array.isArray(input)) return input;
  if (typeof FileList !== 'undefined' && input instanceof FileList) return Array.from(input);
  if (typeof File !== 'undefined' && input instanceof File) return [input];
  throw new TypeError(`${context} upload expects a File, FileList, or array of Files.`);
};

const getUploadSignatures = async (kind, files) => {
  if (!Array.isArray(files)) {
    throw new TypeError(`Signature request for ${kind} requires an array of Files.`);
  }
  if (import.meta.env.DEV) {
    console.debug('[image-upload] Signature argument type', kind, 'Array', files.length);
    console.debug('[image-upload] Signature request', { kind, count: files.length });
  }
  const response = await api.post('/admin/uploads/signatures', {
    kind,
    files: files.map((file) => ({ name: file.name, type: file.type, size: file.size })),
  });
  const signing = response.data?.data;
  if (!signing || !['local', 'cloudinary'].includes(signing.storage)) {
    throw new Error('Upload signatures response did not include a supported storage mode.');
  }
  if (signing.storage === 'cloudinary' && (!Array.isArray(signing.uploads) || signing.uploads.length !== files.length)) {
    throw new Error(`Upload signatures response contains ${signing.uploads?.length || 0} upload(s) for ${files.length} file(s).`);
  }
  if (import.meta.env.DEV) {
    console.debug('[image-upload] Signature response', {
      kind,
      storage: signing.storage,
      count: signing.storage === 'cloudinary' ? signing.uploads.length : 0,
    });
  }
  return signing;
};

const validateUploadFiles = (files, maximumCount) => {
  if (files.length < 1 || files.length > maximumCount) {
    throw new Error(`Select between 1 and ${maximumCount} image(s) to upload.`);
  }
  for (const file of files) {
    const extension = `.${String(file.name || '').split('.').pop().toLowerCase()}`;
    if (!ALLOWED_UPLOAD_TYPES.has((file.type || '').toLowerCase()) ||
        !ALLOWED_UPLOAD_EXTENSIONS.has(extension)) {
      throw new Error(`Unsupported image format for "${file.name}". Upload JPG, JPEG, PNG, or WebP.`);
    }
    if (!file.size || file.size > MAX_UPLOAD_SIZE) {
      throw new Error(`"${file.name}" must be smaller than 5 MB.`);
    }
  }
};

const uploadFilesDirectOrLocally = async (kind, files, onUploadProgress, localUpload) => {
  if (!Array.isArray(files)) throw new TypeError(`${kind} upload requires an array of Files.`);
  const signing = await getUploadSignatures(kind, files);
  if (signing.storage === 'local') {
    if (import.meta.env.DEV) console.debug('[image-upload] Local fallback started', { kind, count: files.length });
    return localUpload();
  }
  if (import.meta.env.DEV) console.debug('[image-upload] Cloudinary upload started', { kind, count: files.length });
  const uploads = await Promise.all(
    files.map((file, index) =>
      uploadSignedFileToCloudinary(file, signing.uploads[index], onUploadProgress)
    )
  );
  return uploads;
};

// ── 1. Dashboard Metrics ──────────────────────────────────────
export const getDashboardStats = async (params = {}) => {
  const response = await api.get('/admin/dashboard-stats', { params });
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
  const selectedFiles = normalizeUploadFiles(files, 'Product');
  validateUploadFiles(selectedFiles, 6);
  const images = await uploadFilesDirectOrLocally('products', selectedFiles, onUploadProgress, async () => {
    const formData = new FormData();
    selectedFiles.forEach((file) => formData.append('images', file));
    const response = await api.post('/admin/uploads/products', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    });
    return response.data.data.images;
  });
  return { success: true, message: 'Product images uploaded successfully', data: { images } };
};

export const uploadCategoryImage = async (fileInput, onUploadProgress) => {
  const selectedFiles = normalizeUploadFiles(fileInput, 'Category');
  validateUploadFiles(selectedFiles, 1);
  const [file] = selectedFiles;
  const [image] = await uploadFilesDirectOrLocally('categories', [file], onUploadProgress, async () => {
    const formData = new FormData();
    formData.append('image', file);
    const response = await api.post('/admin/uploads/categories', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    });
    return [response.data.data];
  });
  return { success: true, message: 'Category image uploaded successfully', data: image };
};

export const uploadBannerImage = async (fileInput, onUploadProgress) => {
  const selectedFiles = normalizeUploadFiles(fileInput, 'Banner');
  validateUploadFiles(selectedFiles, 1);
  const [file] = selectedFiles;
  const [image] = await uploadFilesDirectOrLocally('banners', [file], onUploadProgress, async () => {
    const formData = new FormData();
    formData.append('image', file);
    const response = await api.post('/admin/uploads/banners', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    });
    return [response.data.data];
  });
  return { success: true, message: 'Banner image uploaded successfully', data: image };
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

// ── Footer Links & Website Page Content CMS ──────────────────
export const getAdminFooterLinks = async () => (await api.get('/admin/footer-links')).data;
export const createFooterLink = async (data) => (await api.post('/admin/footer-links', data)).data;
export const updateFooterLink = async (id, data) => (await api.put(`/admin/footer-links/${id}`, data)).data;
export const deleteFooterLink = async (id) => (await api.delete(`/admin/footer-links/${id}`)).data;
export const reorderFooterLinks = async (orderedIds) => (await api.patch('/admin/footer-links/reorder', { orderedIds })).data;
export const restoreDefaultFooterLinks = async () => (await api.post('/admin/footer-links/restore-defaults')).data;
export const getAdminPageContents = async () => (await api.get('/admin/page-contents')).data;
export const saveAdminPageContent = async (slug, data) => (await api.put(`/admin/page-contents/${slug}`, data)).data;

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

export const deleteCategory = async (id, options = {}) => {
  const payload = options?.reassignToCategoryId
    ? { data: { reassignToCategoryId: options.reassignToCategoryId } }
    : undefined;
  const response = await api.delete(`/admin/categories/${id}`, payload);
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

// ── 11. Pre-Order Management ──────────────────────────────────
export const getAdminPreOrders = async (params = {}) => {
  const response = await api.get('/admin/pre-orders', { params });
  return response.data;
};

export const updateAdminPreOrderOrder = async (orderId, payload) => {
  const response = await api.patch(`/admin/pre-orders/orders/${orderId}`, payload);
  return response.data;
};
