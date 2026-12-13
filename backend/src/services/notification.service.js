// backend/src/services/notification.service.js
// Manages in-app notifications with persistent Prisma support and in-memory fallback.

import prisma from '../config/prismaClient.js';

// In-memory store for development when database server is offline
const fallbackNotifications = [];
let nextFallbackNotificationId = 1;

/**
 * Create a new notification for a user
 */
export const createNotification = async (userId, { title, message, type = 'INFO', link = null }) => {
  try {
    const notification = await prisma.notification.create({
      data: {
        userId,
        title,
        message,
        type,
        link,
      },
    });
    return notification;
  } catch (err) {
    const fallbackNotif = {
      id: nextFallbackNotificationId++,
      userId,
      title,
      message,
      type,
      link,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    fallbackNotifications.unshift(fallbackNotif);
    return fallbackNotif;
  }
};

/**
 * Notify all active Admin users (e.g., new orders, wholesale applications, low-stock alerts).
 */
export const notifyAdmins = async ({ title, message, type = 'INFO', link = null }) => {
  try {
    const admins = await prisma.user.findMany({
      where: { role: 'ADMIN', isActive: true },
      select: { id: true },
    });
    if (!admins.length) return [];
    await prisma.notification.createMany({
      data: admins.map((a) => ({
        userId: a.id,
        title,
        message,
        type,
        link,
      })),
    });
    return admins.map((a) => a.id);
  } catch (err) {
    return [];
  }
};

/**
 * Fetch notifications for a specific user (optionally only unread active notifications)
 */
export const getUserNotifications = async (userId, { unreadOnly = false } = {}) => {
  try {
    const where = unreadOnly ? { userId, isRead: false } : { userId };
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);
    return { notifications, unreadCount };
  } catch (err) {
    const userNotifs = fallbackNotifications.filter(
      (n) => n.userId === userId && (!unreadOnly || !n.isRead)
    );
    const unreadCount = fallbackNotifications.filter((n) => n.userId === userId && !n.isRead).length;
    return { notifications: userNotifs, unreadCount };
  }
};

/**
 * Mark a single notification as read (strictly scoped to owner userId)
 */
export const markNotificationAsRead = async (notificationId, userId) => {
  const id = parseInt(notificationId, 10);
  if (Number.isNaN(id) || id <= 0) {
    const err = new Error('Invalid notification ID');
    err.statusCode = 400;
    throw err;
  }

  try {
    const result = await prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
    if (result.count === 0) {
      const err = new Error('Notification not found or access denied');
      err.statusCode = 404;
      throw err;
    }
    return result;
  } catch (err) {
    if (err.statusCode) throw err;
    const notif = fallbackNotifications.find(
      (n) => n.id === id && n.userId === userId
    );
    if (!notif) {
      const notFound = new Error('Notification not found or access denied');
      notFound.statusCode = 404;
      throw notFound;
    }
    notif.isRead = true;
    return { count: 1 };
  }
};

/**
 * Mark all notifications as read for a user
 */
export const markAllNotificationsAsRead = async (userId) => {
  try {
    const result = await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return result;
  } catch (err) {
    let count = 0;
    fallbackNotifications.forEach((n) => {
      if (n.userId === userId && !n.isRead) {
        n.isRead = true;
        count++;
      }
    });
    return { count };
  }
};
