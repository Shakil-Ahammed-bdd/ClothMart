// backend/src/controllers/category.controller.js
// Request handlers for category endpoints.

import * as categoryService from '../services/category.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getCategories = async (req, res, next) => {
  try {
    const categories = await categoryService.getAllCategories();
    sendSuccess(res, categories, 'Categories fetched successfully');
  } catch (err) {
    next(err);
  }
};

export const getCategoryBySlug = async (req, res, next) => {
  try {
    const category = await categoryService.getCategoryBySlug(req.params.slug);
    sendSuccess(res, category, 'Category details fetched successfully');
  } catch (err) {
    next(err);
  }
};
