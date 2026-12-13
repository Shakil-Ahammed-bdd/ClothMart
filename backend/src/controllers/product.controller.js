// backend/src/controllers/product.controller.js
// Controllers for retail and wholesale product endpoints.

import * as productService from '../services/product.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

/**
 * GET /api/products/retail
 * Public retail listing with search, filters, pagination.
 * Wholesale prices are NEVER exposed here.
 */
export const getRetailProducts = async (req, res, next) => {
  try {
    const {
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
      remainingPage,
      remainingLimit,
      sortBy,
      sort,
      page,
      limit,
    } = req.query;

    const result = await productService.getRetailProducts({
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
      remainingPage,
      remainingLimit,
      sortBy: sortBy || sort,
      page,
      limit,
    });

    sendSuccess(res, result, 'Retail products fetched successfully');
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/products/retail/:slug
 * Public retail product details.
 */
export const getRetailProductBySlug = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const product = await productService.getRetailProductBySlug(slug);
    sendSuccess(res, product, 'Product details fetched successfully');
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/products/wholesale
 * Protected wholesale listing with wholesale pricing and MOQ.
 * Strictly restricted to WHOLESALE_CUSTOMER and ADMIN roles.
 */
export const getWholesaleProducts = async (req, res, next) => {
  try {
    const {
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
      remainingPage,
      remainingLimit,
      sortBy,
      sort,
      page,
      limit,
    } = req.query;

    const result = await productService.getWholesaleProducts({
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
      remainingPage,
      remainingLimit,
      sortBy: sortBy || sort,
      page,
      limit,
    });

    sendSuccess(res, result, 'Wholesale products fetched successfully');
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/products/wholesale/:slug
 * Protected wholesale product details.
 */
export const getWholesaleProductBySlug = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const product = await productService.getWholesaleProductBySlug(slug);
    sendSuccess(res, product, 'Wholesale product details fetched successfully');
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/products/wholesale/validate-cart
 * Validates MOQ compliance, stock levels, and recalculates total prices server-side.
 */
export const validateWholesaleCart = async (req, res, next) => {
  try {
    const { items } = req.body;
    const validationResult = await productService.validateWholesaleCart(items);

    if (!validationResult.isValid) {
      return res.status(400).json({
        success: false,
        message: 'Wholesale cart validation failed. Please check MOQ and stock requirements.',
        errors: validationResult.errors,
        data: validationResult,
      });
    }

    sendSuccess(res, validationResult, 'Wholesale cart validated successfully');
  } catch (err) {
    next(err);
  }
};
