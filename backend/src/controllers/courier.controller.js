// backend/src/controllers/courier.controller.js
// HTTP request handlers for Admin Courier Settings, Shipment Booking, Tracking Sync, and Webhooks.

import * as courierService from '../services/courier/courier.service.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';

export const getCourierSettings = async (_req, res, next) => {
  try {
    const configs = await courierService.getAdminCourierConfigs();
    return sendSuccess(res, configs, 'Courier settings retrieved successfully');
  } catch (err) {
    next(err);
  }
};

export const updateCourierSettings = async (req, res, next) => {
  try {
    const updated = await courierService.updateAdminCourierConfig(
      req.params.provider,
      req.body,
      req.user
    );
    return sendSuccess(res, updated, 'Courier settings updated successfully');
  } catch (err) {
    next(err);
  }
};

export const testCourierConnection = async (req, res, next) => {
  try {
    const result = await courierService.testCourierConnection(req.params.provider, req.user);
    return sendSuccess(res, result, result.message || 'Courier connection test succeeded');
  } catch (err) {
    next(err);
  }
};

export const getOrderShipments = async (req, res, next) => {
  try {
    const shipments = await courierService.getOrderShipmentsForAdmin(req.params.id);
    return sendSuccess(res, shipments, 'Order shipments retrieved successfully');
  } catch (err) {
    next(err);
  }
};

export const createOrderShipment = async (req, res, next) => {
  try {
    const shipment = await courierService.createShipmentForOrder(
      req.params.id,
      req.body,
      req.user
    );
    return sendSuccess(res, shipment, 'Courier shipment booked successfully', 201);
  } catch (err) {
    next(err);
  }
};

export const syncShipmentStatus = async (req, res, next) => {
  try {
    const shipment = await courierService.syncShipmentStatus(req.params.shipmentId, req.user);
    return sendSuccess(res, shipment, 'Shipment tracking status refreshed');
  } catch (err) {
    next(err);
  }
};

export const getCustomerOrderTracking = async (req, res, next) => {
  try {
    const tracking = await courierService.getCustomerOrderTracking(req.params.id, req.user);
    return sendSuccess(res, tracking, 'Order tracking retrieved successfully');
  } catch (err) {
    next(err);
  }
};

export const handleCourierWebhook = async (req, res) => {
  try {
    const result = await courierService.processWebhook(req.params.provider, req);
    for (const [header, value] of Object.entries(result.headers || {})) {
      res.setHeader(header, value);
    }
    return res.status(result.statusCode || 200).json(result.body);
  } catch (err) {
    return sendError(res, err.message || 'Webhook processing failed', err.statusCode || 400);
  }
};
