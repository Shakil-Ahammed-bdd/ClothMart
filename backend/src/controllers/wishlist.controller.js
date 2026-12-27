// backend/src/controllers/wishlist.controller.js
import * as wishlistService from '../services/wishlist.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getWishlist = async (req, res, next) => {
  try {
    const includeWholesale = req.user.role === 'WHOLESALE_CUSTOMER' || req.user.role === 'ADMIN';
    const items = await wishlistService.getUserWishlist(req.user.id, includeWholesale);
    return sendSuccess(res, { items }, 'Wishlist retrieved');
  } catch (err) {
    next(err);
  }
};

export const addWishlistItem = async (req, res, next) => {
  try {
    const includeWholesale = req.user.role === 'WHOLESALE_CUSTOMER' || req.user.role === 'ADMIN';
    const item = await wishlistService.addToWishlist(req.user.id, req.body.productId, includeWholesale);
    return sendSuccess(res, { item }, 'Added to wishlist', 201);
  } catch (err) {
    next(err);
  }
};

export const mergeWishlist = async (req, res, next) => {
  try {
    const includeWholesale = req.user.role === 'WHOLESALE_CUSTOMER' || req.user.role === 'ADMIN';
    const items = await wishlistService.mergeWishlist(req.user.id, req.body.productIds || [], includeWholesale);
    return sendSuccess(res, { items }, 'Wishlist synced');
  } catch (err) {
    next(err);
  }
};

export const removeWishlistItem = async (req, res, next) => {
  try {
    const data = await wishlistService.removeFromWishlist(req.user.id, req.params.productId);
    return sendSuccess(res, data, 'Removed from wishlist');
  } catch (err) {
    next(err);
  }
};
