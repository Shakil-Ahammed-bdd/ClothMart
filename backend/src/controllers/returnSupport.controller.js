// backend/src/controllers/returnSupport.controller.js
import * as svc from '../services/returnSupport.service.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

export const uploadReturnImages = async (req, res) => {
  const files = req.files || [];
  if (!files.length) {
    return sendError(res, 'Please select at least one photo to upload.', 400);
  }
  const uploaded = files.map((file) => ({
    url: `/api/uploads/returns/${file.filename}`,
    filename: file.filename,
  }));
  return sendSuccess(res, { images: uploaded }, 'Photos uploaded', 201);
};

export const createReturnRequest = async (req, res, next) => {
  try {
    const request = await svc.createReturnRequest(req.user.id, req.body);
    return sendSuccess(res, { request }, 'Return/Exchange request submitted', 201);
  } catch (err) {
    next(err);
  }
};

export const getMyReturns = async (req, res, next) => {
  try {
    const requests = await svc.getMyReturnRequests(req.user.id);
    return sendSuccess(res, { requests }, 'Your return/exchange requests retrieved');
  } catch (err) {
    next(err);
  }
};

export const createSupportTicket = async (req, res, next) => {
  try {
    const ticket = await svc.createSupportTicket(req.user?.id || null, req.body);
    return sendSuccess(res, { ticket }, 'Support request submitted', 201);
  } catch (err) {
    next(err);
  }
};

export const getMySupportTickets = async (req, res, next) => {
  try {
    const tickets = await svc.getMySupportTickets(req.user.id);
    return sendSuccess(res, { tickets }, 'Your support tickets retrieved');
  } catch (err) {
    next(err);
  }
};
