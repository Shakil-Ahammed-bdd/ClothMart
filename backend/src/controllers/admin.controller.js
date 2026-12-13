// backend/src/controllers/admin.controller.js
// Controllers for all admin dashboard features.

import fs from 'fs';
import crypto from 'crypto';
import { validationResult } from 'express-validator';
import * as adminService from '../services/admin.service.js';
import * as bannerService from '../services/banner.service.js';
import * as wholesaleService from '../services/wholesale.service.js';
import * as productService from '../services/product.service.js';
import * as categoryService from '../services/category.service.js';
import * as orderService from '../services/order.service.js';
import * as inventoryService from '../services/inventory.service.js';
import * as analyticsService from '../services/analytics.service.js';
import * as reviewService    from '../services/review.service.js';
import * as returnSupportSvc from '../services/returnSupport.service.js';
import * as adminOpsService  from '../services/adminOperations.service.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

const checkValidation = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    sendError(res, 'Validation failed', 422, errors.array());
    return false;
  }
  return true;
};

// ── 1. Dashboard Metrics ──────────────────────────────────────
export const getDashboardStats = async (req, res, next) => {
  try {
    const data = await adminService.getDashboardStats();
    sendSuccess(res, data, 'Dashboard statistics retrieved');
  } catch (err) {
    next(err);
  }
};

// ── 2. Product Management ─────────────────────────────────────
// ── 2. Product Management & Image Uploads ─────────────────────
const hasCloudinaryConfig = () => {
  const name = process.env.CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  return Boolean(
    name &&
    key &&
    secret &&
    !name.includes('your_') &&
    !key.includes('your_') &&
    !secret.includes('your_')
  );
};

const uploadFileToCloudinary = async (file) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'clothmart/products';
  const signaturePayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(signaturePayload).digest('hex');

  const form = new FormData();
  const buffer = await fs.promises.readFile(file.path);
  form.append('file', new Blob([buffer], { type: file.mimetype }), file.originalname);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('signature', signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });
  if (!response.ok) {
    throw new Error('Cloudinary upload failed');
  }
  const data = await response.json();
  // Clean up temp local file after cloud upload
  await fs.promises.unlink(file.path).catch(() => {});
  return data.secure_url;
};

export const uploadProductImages = async (req, res, next) => {
  try {
    const files = req.files || [];
    if (files.length === 0) {
      return sendError(res, 'Please select at least one JPG, PNG, or WebP image to upload.', 400);
    }

    const useCloud = hasCloudinaryConfig();
    const uploaded = [];
    for (const file of files) {
      let url = `/api/uploads/products/${file.filename}`;
      let storage = 'local';
      if (useCloud) {
        try {
          url = await uploadFileToCloudinary(file);
          storage = 'cloudinary';
        } catch {
          // Fallback to persistent local upload if Cloudinary call fails
          url = `/api/uploads/products/${file.filename}`;
          storage = 'local';
        }
      }
      uploaded.push({
        url,
        filename: file.filename,
        originalName: file.originalname,
        size: file.size,
        mimetype: file.mimetype,
        storage,
      });
    }

    sendSuccess(res, { images: uploaded }, `${uploaded.length} image(s) uploaded successfully`, 201);
  } catch (err) {
    next(err);
  }
};

export const uploadCategoryImage = async (req, res, next) => {
  try {
    const file = req.file;
    if (!file) {
      return sendError(res, 'Please select a JPG, PNG, or WebP image to upload.', 400);
    }

    let url = `/api/uploads/categories/${file.filename}`;
    let storage = 'local';
    if (hasCloudinaryConfig()) {
      try {
        url = await uploadFileToCloudinary(file);
        storage = 'cloudinary';
      } catch {
        url = `/api/uploads/categories/${file.filename}`;
        storage = 'local';
      }
    }

    sendSuccess(
      res,
      {
        url,
        filename: file.filename,
        originalName: file.originalname,
        size: file.size,
        mimetype: file.mimetype,
        storage,
      },
      'Category image uploaded successfully',
      201
    );
  } catch (err) {
    next(err);
  }
};

export const uploadBannerImage = async (req, res, next) => {
  try {
    const file = req.file;
    if (!file) {
      return sendError(res, 'Please select a JPG, PNG, or WebP banner image to upload.', 400);
    }

    let url = `/api/uploads/banners/${file.filename}`;
    let storage = 'local';
    if (hasCloudinaryConfig()) {
      try {
        url = await uploadFileToCloudinary(file);
        storage = 'cloudinary';
      } catch {
        url = `/api/uploads/banners/${file.filename}`;
        storage = 'local';
      }
    }

    sendSuccess(
      res,
      {
        url,
        filename: file.filename,
        originalName: file.originalname,
        size: file.size,
        mimetype: file.mimetype,
        storage,
      },
      'Banner image uploaded successfully',
      201
    );
  } catch (err) {
    next(err);
  }
};

export const getProducts = async (req, res, next) => {
  try {
    const { search, categoryId, status, page, limit } = req.query;
    const result = await productService.getAdminProducts({ search, categoryId, status, page, limit });
    sendSuccess(res, result, 'Products retrieved successfully');
  } catch (err) {
    next(err);
  }
};

export const getProductById = async (req, res, next) => {
  try {
    const product = await productService.getAdminProductById(req.params.id);
    sendSuccess(res, product, 'Product details retrieved');
  } catch (err) {
    next(err);
  }
};

export const createProduct = async (req, res, next) => {
  try {
    if (!checkValidation(req, res)) return;
    const product = await productService.createProduct(req.body);
    sendSuccess(res, product, 'Product created successfully', 201);
  } catch (err) {
    next(err);
  }
};

export const updateProduct = async (req, res, next) => {
  try {
    const product = await productService.updateProduct(req.params.id, req.body);
    sendSuccess(res, product, 'Product updated successfully');
  } catch (err) {
    next(err);
  }
};

export const deleteProduct = async (req, res, next) => {
  try {
    const result = await productService.deleteProduct(req.params.id);
    sendSuccess(res, result, result.message);
  } catch (err) {
    next(err);
  }
};

// ── 3. Category Management ────────────────────────────────────
export const getCategories = async (req, res, next) => {
  try {
    const { search, page, limit } = req.query;
    const result = await categoryService.getAdminCategories({ search, page, limit });
    sendSuccess(res, result, 'Categories retrieved successfully');
  } catch (err) {
    next(err);
  }
};

export const createCategory = async (req, res, next) => {
  try {
    if (!checkValidation(req, res)) return;
    const category = await categoryService.createCategory(req.body);
    sendSuccess(res, category, 'Category created successfully', 201);
  } catch (err) {
    next(err);
  }
};

export const updateCategory = async (req, res, next) => {
  try {
    const category = await categoryService.updateCategory(req.params.id, req.body);
    sendSuccess(res, category, 'Category updated successfully');
  } catch (err) {
    next(err);
  }
};

export const deleteCategory = async (req, res, next) => {
  try {
    const result = await categoryService.deleteCategory(req.params.id);
    sendSuccess(res, result, result.message);
  } catch (err) {
    next(err);
  }
};

// ── 4. Customer Management ────────────────────────────────────
export const getCustomers = async (req, res, next) => {
  try {
    const { search, status, page, limit } = req.query;
    const result = await adminService.getCustomers({ search, status, page, limit });
    sendSuccess(res, result, 'Customers retrieved successfully');
  } catch (err) {
    next(err);
  }
};

export const getCustomerById = async (req, res, next) => {
  try {
    const customer = await adminService.getCustomerById(req.params.id);
    sendSuccess(res, customer, 'Customer profile retrieved successfully');
  } catch (err) {
    next(err);
  }
};

export const updateCustomerProfile = async (req, res, next) => {
  try {
    const updated = await adminService.updateCustomerProfile(req.params.id, req.body, req.user);
    sendSuccess(res, updated, 'Customer profile updated successfully');
  } catch (err) {
    next(err);
  }
};

export const toggleUserStatus = async (req, res, next) => {
  try {
    const result = await adminService.toggleUserStatus(req.params.id, req.user);
    sendSuccess(res, result, result.message);
  } catch (err) {
    next(err);
  }
};

// ── 5. Wholesale Customers & Applications ─────────────────────
export const getWholesaleCustomers = async (req, res, next) => {
  try {
    const { search, page, limit } = req.query;
    const result = await adminService.getWholesaleCustomers({ search, page, limit });
    sendSuccess(res, result, 'Wholesale customers retrieved');
  } catch (err) {
    next(err);
  }
};

export const revokeWholesaleAccess = async (req, res, next) => {
  try {
    const { reason } = req.body || {};
    const result = await adminService.revokeWholesaleAccess(req.params.id, req.user, reason);
    sendSuccess(res, result, result.message);
  } catch (err) {
    next(err);
  }
};

export const getWholesaleApplications = async (req, res, next) => {
  try {
    const { status, search, page, limit } = req.query;
    const result = await wholesaleService.getAllApplications({ status, search, page, limit });
    sendSuccess(res, result, 'Wholesale applications retrieved');
  } catch (err) {
    next(err);
  }
};

export const getWholesaleApplicationById = async (req, res, next) => {
  try {
    const application = await wholesaleService.getApplicationById(req.params.id);
    sendSuccess(res, application, 'Application details retrieved');
  } catch (err) {
    next(err);
  }
};

export const approveWholesaleApplication = async (req, res, next) => {
  try {
    const result = await wholesaleService.approveApplication(req.params.id, req.user);
    sendSuccess(res, result, result.message);
  } catch (err) {
    next(err);
  }
};

export const rejectWholesaleApplication = async (req, res, next) => {
  try {
    if (!checkValidation(req, res)) return;
    const { reason } = req.body;
    const result = await wholesaleService.rejectApplication(req.params.id, req.user, reason);
    sendSuccess(res, result, result.message);
  } catch (err) {
    next(err);
  }
};

// ── 6. Admin Management ───────────────────────────────────────
export const getAdmins = async (req, res, next) => {
  try {
    const admins = await adminService.getAdmins();
    sendSuccess(res, admins, 'Administrators retrieved');
  } catch (err) {
    next(err);
  }
};

export const createAdminUser = async (req, res, next) => {
  try {
    if (!checkValidation(req, res)) return;
    const newAdmin = await adminService.createAdminUser(req.body, req.user);
    sendSuccess(res, newAdmin, 'New administrator account created successfully', 201);
  } catch (err) {
    next(err);
  }
};

// ── 7. Orders Management ──────────────────────────────────────
export const getOrders = async (req, res, next) => {
  try {
    const { status, deliveryStatus, orderType, search, dateFrom, dateTo, awaitingDispatch, page, limit } = req.query;
    const result = await adminService.getAdminOrders({
      status,
      deliveryStatus,
      orderType,
      search,
      dateFrom,
      dateTo,
      awaitingDispatch,
      page,
      limit,
    });
    sendSuccess(res, result, 'Orders retrieved');
  } catch (err) {
    next(err);
  }
};

export const getOrderById = async (req, res, next) => {
  try {
    const order = await orderService.getOrderById(req.params.id, req.user);
    sendSuccess(res, order, 'Order details retrieved');
  } catch (err) {
    next(err);
  }
};

export const updateOrderStatus = async (req, res, next) => {
  try {
    const { status, notes } = req.body;
    const updated = await orderService.updateOrderStatusWorkflow(
      req.params.id,
      status,
      req.user,
      notes
    );
    sendSuccess(res, updated, 'Order status updated successfully');
  } catch (err) {
    next(err);
  }
};

export const updateDeliveryStatus = async (req, res, next) => {
  try {
    const { deliveryStatus, trackingNumber, deliveryPartner, deliveryNotes } = req.body;
    const updated = await orderService.updateDeliveryStatusWorkflow(
      req.params.id,
      { deliveryStatus, trackingNumber, deliveryPartner, deliveryNotes },
      req.user
    );
    sendSuccess(res, updated, 'Delivery status updated successfully');
  } catch (err) {
    next(err);
  }
};

// ── 8. Inventory Management ───────────────────────────────────
export const getInventory = async (req, res, next) => {
  try {
    const { search, productId, size, color, lowStockOnly, threshold, page, limit } = req.query;
    const result = await inventoryService.getInventory({
      search,
      productId,
      size,
      color,
      lowStockOnly,
      threshold,
      page,
      limit,
    });
    sendSuccess(res, result, 'Inventory retrieved successfully');
  } catch (err) {
    next(err);
  }
};

export const adjustStock = async (req, res, next) => {
  try {
    const { variantId, changedQuantity, reason } = req.body;
    const result = await inventoryService.adjustStock(
      { variantId, changedQuantity, reason },
      req.user
    );
    sendSuccess(res, result, 'Stock adjusted successfully');
  } catch (err) {
    next(err);
  }
};

export const getAdjustmentHistory = async (req, res, next) => {
  try {
    const { variantId, page, limit } = req.query;
    const result = await inventoryService.getAdjustmentHistory({ variantId, page, limit });
    sendSuccess(res, result, 'Adjustment history retrieved');
  } catch (err) {
    next(err);
  }
};

// ── 9. Analytics & Reports ────────────────────────────────────
export const getAnalyticsOverview = async (req, res, next) => {
  try {
    const { range, startDate, endDate } = req.query;
    const data = await analyticsService.getAnalyticsOverview({ range, startDate, endDate });
    sendSuccess(res, data, 'Analytics overview retrieved successfully');
  } catch (err) {
    next(err);
  }
};

export const exportReportCSV = async (req, res, next) => {
  try {
    const { reportType } = req.params;
    const { range, startDate, endDate } = req.query;
    const csvData = await analyticsService.generateReportCSV(reportType, {
      range,
      startDate,
      endDate,
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="clothmart-${reportType}-report-${Date.now()}.csv"`
    );
    res.status(200).send(csvData);
  } catch (err) {
    next(err);
  }
};

// ── 10. Store Settings ────────────────────────────────────────
export const getSettings = async (req, res, next) => {
  try {
    const settings = await adminService.getStoreSettings();
    sendSuccess(res, settings, 'Store settings retrieved');
  } catch (err) {
    next(err);
  }
};

export const updateSettings = async (req, res, next) => {
  try {
    const settings = await adminService.updateStoreSettings(req.body);
    sendSuccess(res, settings, 'Store settings updated successfully');
  } catch (err) {
    next(err);
  }
};

// ── Portal Banner Management (Retail & Wholesale) ───────────────
export const getBanners = async (req, res, next) => {
  try {
    const banners = await bannerService.adminListBanners(req.query.portal);
    sendSuccess(res, banners, 'Banners retrieved successfully');
  } catch (err) {
    next(err);
  }
};

export const createBanner = async (req, res, next) => {
  try {
    const banner = await bannerService.adminCreateBanner(req.body, req.user);
    sendSuccess(res, banner, 'Banner created successfully', 201);
  } catch (err) {
    next(err);
  }
};

export const updateBanner = async (req, res, next) => {
  try {
    const banner = await bannerService.adminUpdateBanner(req.params.id, req.body, req.user);
    sendSuccess(res, banner, 'Banner updated successfully');
  } catch (err) {
    next(err);
  }
};

export const reorderBanners = async (req, res, next) => {
  try {
    const banners = await bannerService.adminReorderBanners(
      req.body?.portal,
      req.body?.orderedIds,
      req.user
    );
    sendSuccess(res, banners, 'Banners reordered successfully');
  } catch (err) {
    next(err);
  }
};

export const deleteBanner = async (req, res, next) => {
  try {
    const result = await bannerService.adminDeleteBanner(req.params.id, req.user);
    sendSuccess(res, result, 'Banner deleted successfully');
  } catch (err) {
    next(err);
  }
};

// ── 11. Reviews Moderation ────────────────────────────────────
export const getReviews = async (req, res, next) => {
  try {
    const reviews = await reviewService.adminListReviews(req.query);
    sendSuccess(res, { reviews }, 'Reviews retrieved');
  } catch (err) {
    next(err);
  }
};

export const moderateReview = async (req, res, next) => {
  try {
    const review = await reviewService.adminModerateReview(req.params.id, req.body);
    sendSuccess(res, { review }, 'Review moderated');
  } catch (err) {
    next(err);
  }
};

// ── 12. Return & Exchange Requests ────────────────────────────
export const getReturnRequests = async (req, res, next) => {
  try {
    const requests = await returnSupportSvc.adminListReturnRequests(req.query.status);
    sendSuccess(res, { requests }, 'Return requests retrieved');
  } catch (err) {
    next(err);
  }
};

export const updateReturnRequest = async (req, res, next) => {
  try {
    const request = await returnSupportSvc.adminUpdateReturnRequest(req.params.id, req.body);
    sendSuccess(res, { request }, 'Return request updated');
  } catch (err) {
    next(err);
  }
};

// ── 13. Support Tickets ───────────────────────────────────────
export const getSupportTickets = async (req, res, next) => {
  try {
    const tickets = await returnSupportSvc.adminListSupportTickets(req.query.status);
    sendSuccess(res, { tickets }, 'Support tickets retrieved');
  } catch (err) {
    next(err);
  }
};

export const updateSupportTicket = async (req, res, next) => {
  try {
    const ticket = await returnSupportSvc.adminUpdateSupportTicket(req.params.id, req.body);
    sendSuccess(res, { ticket }, 'Support ticket updated');
  } catch (err) {
    next(err);
  }
};

// ── 14. Newsletter Subscribers ────────────────────────────────
export const getNewsletterSubscribers = async (_req, res, next) => {
  try {
    const subscribers = await returnSupportSvc.adminListNewsletterSubscribers();
    sendSuccess(res, { subscribers }, 'Newsletter subscribers retrieved');
  } catch (err) {
    next(err);
  }
};

// ── 15. Global Search, Coupons, Finance & Audit Logs ──────────
export const globalSearch = async (req, res, next) => {
  try {
    const data = await adminOpsService.globalAdminSearch(req.query.q);
    sendSuccess(res, data, 'Search results retrieved');
  } catch (err) {
    next(err);
  }
};

export const getCoupons = async (_req, res, next) => {
  try {
    const coupons = await adminOpsService.listCoupons();
    sendSuccess(res, { coupons }, 'Coupons retrieved');
  } catch (err) {
    next(err);
  }
};

export const createCoupon = async (req, res, next) => {
  try {
    const coupon = await adminOpsService.createCoupon(req.body, req.user.id);
    sendSuccess(res, { coupon }, 'Coupon created', 201);
  } catch (err) {
    next(err);
  }
};

export const updateCoupon = async (req, res, next) => {
  try {
    const coupon = await adminOpsService.updateCoupon(req.params.id, req.body, req.user.id);
    sendSuccess(res, { coupon }, 'Coupon updated');
  } catch (err) {
    next(err);
  }
};

export const deleteCoupon = async (req, res, next) => {
  try {
    const data = await adminOpsService.deleteCoupon(req.params.id, req.user.id);
    sendSuccess(res, data, 'Coupon deleted');
  } catch (err) {
    next(err);
  }
};

export const getFinanceOverview = async (_req, res, next) => {
  try {
    const data = await adminOpsService.getFinanceOverview();
    sendSuccess(res, data, 'Finance overview retrieved');
  } catch (err) {
    next(err);
  }
};

export const getAuditLogs = async (_req, res, next) => {
  try {
    const logs = await adminOpsService.listAuditLogs();
    sendSuccess(res, { logs }, 'Audit logs retrieved');
  } catch (err) {
    next(err);
  }
};
