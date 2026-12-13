// backend/src/controllers/reservation.controller.js
import * as reservationService from '../services/reservation.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

const getSessionKey = (req) =>
  req.headers['x-cart-session'] || req.body?.sessionKey || req.query?.sessionKey || null;

export const getReservations = async (req, res, next) => {
  try {
    const data = await reservationService.getOwnerReservations({
      userId: req.user?.id || null,
      sessionKey: getSessionKey(req),
    });
    sendSuccess(res, data, 'Reservations retrieved');
  } catch (err) {
    next(err);
  }
};

export const reserveItems = async (req, res, next) => {
  try {
    const { items, orderType, mode } = req.body;
    const data = await reservationService.reserveItems({
      userId: req.user?.id || null,
      userRole: req.user?.role || null,
      sessionKey: getSessionKey(req),
      orderType: orderType || 'RETAIL',
      mode: mode || 'add',
      items,
    });
    sendSuccess(res, data, 'Stock reserved successfully', 201);
  } catch (err) {
    next(err);
  }
};

export const updateReservationQty = async (req, res, next) => {
  try {
    const { quantity, orderType } = req.body;
    const variantId = parseInt(req.params.variantId, 10);
    const qty = parseInt(quantity, 10);

    if (!qty || qty <= 0) {
      const result = await reservationService.releaseVariantReservation({
        userId: req.user?.id || null,
        sessionKey: getSessionKey(req),
        variantId,
      });
      return sendSuccess(res, result, 'Reservation released');
    }

    const data = await reservationService.reserveItems({
      userId: req.user?.id || null,
      userRole: req.user?.role || null,
      sessionKey: getSessionKey(req),
      orderType: orderType || 'RETAIL',
      mode: 'set',
      items: [{ variantId, quantity: qty }],
    });
    sendSuccess(res, data, 'Reservation updated');
  } catch (err) {
    next(err);
  }
};

export const releaseReservation = async (req, res, next) => {
  try {
    const result = await reservationService.releaseVariantReservation({
      userId: req.user?.id || null,
      sessionKey: getSessionKey(req),
      variantId: req.params.variantId,
    });
    sendSuccess(res, result, 'Reservation released');
  } catch (err) {
    next(err);
  }
};

export const mergeGuestReservations = async (req, res, next) => {
  try {
    const result = await reservationService.mergeGuestReservations({
      userId: req.user.id,
      sessionKey: getSessionKey(req),
    });
    sendSuccess(res, result, 'Guest reservations merged');
  } catch (err) {
    next(err);
  }
};
