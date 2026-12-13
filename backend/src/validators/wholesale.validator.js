// backend/src/validators/wholesale.validator.js
// Validation chains for wholesale application submission and review.

import { body } from 'express-validator';

export const applyWholesaleValidator = [
  body('businessName')
    .trim()
    .notEmpty().withMessage('Business name is required')
    .isLength({ min: 2, max: 100 }).withMessage('Business name must be 2–100 characters'),

  body('contactPerson')
    .trim()
    .notEmpty().withMessage('Owner or contact person name is required')
    .isLength({ min: 2, max: 60 }).withMessage('Contact name must be 2–60 characters'),

  body('businessEmail')
    .trim()
    .notEmpty().withMessage('Business email is required')
    .isEmail().withMessage('Please provide a valid email address')
    .normalizeEmail(),

  body('phone')
    .trim()
    .notEmpty().withMessage('Phone number is required')
    .matches(/^(\+880|0)?1[3-9]\d{8}$/)
    .withMessage('Please provide a valid Bangladeshi phone number (e.g. 01XXXXXXXXX)'),

  body('businessAddress')
    .trim()
    .notEmpty().withMessage('Business address is required')
    .isLength({ min: 5, max: 255 }).withMessage('Address must be 5–255 characters'),

  body('businessType')
    .trim()
    .notEmpty().withMessage('Business type is required'),

  body('description')
    .trim()
    .notEmpty().withMessage('Business description is required')
    .isLength({ min: 10, max: 1000 }).withMessage('Description must be at least 10 characters'),

  body('tradeLicense')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 50 }).withMessage('Trade license number cannot exceed 50 characters'),

  body('taxId')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 50 }).withMessage('TIN / Tax ID cannot exceed 50 characters'),

  body('website')
    .optional({ checkFalsy: true })
    .trim()
    .isURL().withMessage('Please provide a valid website URL'),
];

export const rejectApplicationValidator = [
  body('reason')
    .trim()
    .notEmpty().withMessage('A rejection reason is required')
    .isLength({ min: 5, max: 500 }).withMessage('Rejection reason must be 5–500 characters'),
];
