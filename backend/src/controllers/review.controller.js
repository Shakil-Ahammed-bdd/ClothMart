// backend/src/controllers/review.controller.js
import * as reviewService from '../services/review.service.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

export const getProductReviews = async (req, res, next) => {
  try {
    const data = await reviewService.getProductReviews(req.params.productId, req.query);
    return sendSuccess(res, data, 'Product reviews retrieved');
  } catch (err) {
    next(err);
  }
};

export const uploadReviewImages = async (req, res) => {
  const files = req.files || [];
  if (!files.length) {
    return sendError(res, 'Please select at least one review image to upload.', 400);
  }
  const uploaded = files.map((file) => ({
    url: `/api/uploads/reviews/${file.filename}`,
    filename: file.filename,
  }));
  return sendSuccess(res, { images: uploaded }, 'Review images uploaded', 201);
};

export const createReview = async (req, res, next) => {
  try {
    const review = await reviewService.createReview(req.user.id, req.body);
    return sendSuccess(res, { review }, 'Review submitted successfully', 201);
  } catch (err) {
    next(err);
  }
};

export const updateReview = async (req, res, next) => {
  try {
    const review = await reviewService.updateReview(req.params.id, req.user.id, req.body);
    return sendSuccess(res, { review }, 'Review updated successfully');
  } catch (err) {
    next(err);
  }
};

export const deleteReview = async (req, res, next) => {
  try {
    const data = await reviewService.deleteReview(req.params.id, req.user.id, req.user.role === 'ADMIN');
    return sendSuccess(res, data, 'Review deleted successfully');
  } catch (err) {
    next(err);
  }
};

export const markHelpful = async (req, res, next) => {
  try {
    const data = await reviewService.markReviewHelpful(req.params.id);
    return sendSuccess(res, data, 'Marked review as helpful');
  } catch (err) {
    next(err);
  }
};

export const getMyReviews = async (req, res, next) => {
  try {
    const reviews = await reviewService.getMyReviews(req.user.id);
    return sendSuccess(res, { reviews }, 'Your reviews retrieved');
  } catch (err) {
    next(err);
  }
};
