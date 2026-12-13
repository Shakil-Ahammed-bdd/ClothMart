// backend/src/controllers/wholesale.controller.js
// Controllers for customer wholesale application and status tracking.

import { validationResult } from 'express-validator';
import * as wholesaleService from '../services/wholesale.service.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

const checkValidation = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    sendError(res, 'Validation failed', 422, errors.array());
    return false;
  }
  return true;
};

export const getWholesaleStatus = async (req, res, next) => {
  try {
    const result = await wholesaleService.getWholesaleStatus(req.user.id, req.user.role);
    sendSuccess(res, result, 'Wholesale status retrieved');
  } catch (err) {
    next(err);
  }
};

export const getMyApplication = async (req, res, next) => {
  try {
    const application = await wholesaleService.getMyApplication(req.user.id);
    sendSuccess(res, application, 'Application details retrieved');
  } catch (err) {
    next(err);
  }
};

export const applyWholesale = async (req, res, next) => {
  try {
    if (!checkValidation(req, res)) return;
    const application = await wholesaleService.submitWholesaleApplication(
      req.user.id,
      req.user.role,
      req.body
    );
    sendSuccess(res, application, 'Wholesale application submitted successfully', 201);
  } catch (err) {
    next(err);
  }
};
