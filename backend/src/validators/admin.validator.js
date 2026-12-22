// backend/src/validators/admin.validator.js
// Validation chains for admin product, category, admin user creation, and store settings.

import { body } from 'express-validator';

export const createProductValidator = [
  body('name')
    .trim()
    .notEmpty().withMessage('Product name is required')
    .isLength({ min: 3, max: 150 }).withMessage('Product name must be 3–150 characters'),

  body('categoryId')
    .notEmpty().withMessage('Category is required')
    .isInt({ min: 1 }).withMessage('Valid category ID is required'),

  body('basePrice')
    .optional({ nullable: true })
    .isFloat({ min: 1 }).withMessage('Base price must be a positive number'),

  body('retailDiscountPct')
    .optional()
    .isFloat({ min: 0, max: 100 }).withMessage('Retail discount must be between 0 and 100'),

  body('wholesaleDiscountPct')
    .optional()
    .isFloat({ min: 0, max: 100 }).withMessage('Wholesale discount must be between 0 and 100'),

  body('retailPrice')
    .optional()
    .isFloat({ min: 0 }).withMessage('Retail price must be a valid non-negative number'),

  body('wholesalePrice')
    .optional()
    .isFloat({ min: 0 }).withMessage('Wholesale price must be a valid non-negative number'),

  body('moq')
    .optional()
    .isInt({ min: 1 }).withMessage('MOQ must be at least 1 unit'),

  body('description')
    .optional()
    .trim()
    .isLength({ max: 2000 }).withMessage('Description cannot exceed 2000 characters'),

  body('showOnRetail')
    .optional()
    .custom((value) => value === true || value === false || value === 'true' || value === 'false')
    .withMessage('showOnRetail must be a boolean value'),

  body('showOnWholesale')
    .optional()
    .custom((value) => value === true || value === false || value === 'true' || value === 'false')
    .withMessage('showOnWholesale must be a boolean value'),
];

export const updateProductValidator = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 3, max: 150 }).withMessage('Product name must be 3–150 characters'),

  body('categoryId')
    .optional()
    .isInt({ min: 1 }).withMessage('Valid category ID is required'),

  body('basePrice')
    .optional({ nullable: true })
    .isFloat({ min: 1 }).withMessage('Base price must be a positive number'),

  body('retailDiscountPct')
    .optional()
    .isFloat({ min: 0, max: 100 }).withMessage('Retail discount must be between 0 and 100'),

  body('wholesaleDiscountPct')
    .optional()
    .isFloat({ min: 0, max: 100 }).withMessage('Wholesale discount must be between 0 and 100'),

  body('retailPrice')
    .optional()
    .isFloat({ min: 0 }).withMessage('Retail price must be a valid non-negative number'),

  body('wholesalePrice')
    .optional()
    .isFloat({ min: 0 }).withMessage('Wholesale price must be a valid non-negative number'),

  body('moq')
    .optional()
    .isInt({ min: 1 }).withMessage('MOQ must be at least 1 unit'),

  body('description')
    .optional()
    .trim()
    .isLength({ max: 2000 }).withMessage('Description cannot exceed 2000 characters'),

  body('showOnRetail')
    .optional()
    .custom((value) => value === true || value === false || value === 'true' || value === 'false')
    .withMessage('showOnRetail must be a boolean value'),

  body('showOnWholesale')
    .optional()
    .custom((value) => value === true || value === false || value === 'true' || value === 'false')
    .withMessage('showOnWholesale must be a boolean value'),
];

export const createCategoryValidator = [
  body('name')
    .trim()
    .notEmpty().withMessage('Category name is required')
    .isLength({ min: 2, max: 80 }).withMessage('Category name must be 2–80 characters'),

  body('description')
    .optional()
    .trim()
    .isLength({ max: 3000 }).withMessage('Description cannot exceed 3000 characters'),
  body('showOnRetail')
    .optional()
    .custom((value) => value === true || value === false || value === 'true' || value === 'false')
    .withMessage('showOnRetail must be a boolean value'),
  body('showOnWholesale')
    .optional()
    .custom((value) => value === true || value === false || value === 'true' || value === 'false')
    .withMessage('showOnWholesale must be a boolean value'),
];

export const updateCategoryValidator = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 }).withMessage('Category name must be 2–80 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 3000 }).withMessage('Description cannot exceed 3000 characters'),
  body('showOnRetail')
    .optional()
    .custom((value) => value === true || value === false || value === 'true' || value === 'false')
    .withMessage('showOnRetail must be a boolean value'),
  body('showOnWholesale')
    .optional()
    .custom((value) => value === true || value === false || value === 'true' || value === 'false')
    .withMessage('showOnWholesale must be a boolean value'),
];

export const createAdminValidator = [
  body('name')
    .trim()
    .notEmpty().withMessage('Full name is required')
    .isLength({ min: 2, max: 60 }).withMessage('Name must be 2–60 characters'),

  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email address')
    .normalizeEmail(),

  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter')
    .matches(/[a-z]/).withMessage('Password must contain at least one lowercase letter')
    .matches(/[0-9]/).withMessage('Password must contain at least one number'),

  body('phone')
    .optional({ checkFalsy: true })
    .trim()
    .matches(/^(\+880|0)?1[3-9]\d{8}$/)
    .withMessage('Please provide a valid Bangladeshi phone number'),
];
