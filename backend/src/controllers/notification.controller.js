// backend/src/controllers/notification.controller.js
import * as notificationService from '../services/notification.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getNotifications = async (req, res, next) => {
  try {
    const unreadOnly = req.query.unreadOnly === 'true';
    const data = await notificationService.getUserNotifications(req.user.id, { unreadOnly });
    sendSuccess(res, data, 'Notifications retrieved');
  } catch (err) {
    next(err);
  }
};

export const markAsRead = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await notificationService.markNotificationAsRead(id, req.user.id);
    sendSuccess(res, result, 'Notification marked as read');
  } catch (err) {
    next(err);
  }
};

export const markAllAsRead = async (req, res, next) => {
  try {
    const result = await notificationService.markAllNotificationsAsRead(req.user.id);
    sendSuccess(res, result, 'All notifications marked as read');
  } catch (err) {
    next(err);
  }
};
