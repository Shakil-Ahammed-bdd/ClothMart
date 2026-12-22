// backend/src/realtime/socketServer.js
// Authenticated Socket.IO real-time server for ClothMart Live Support Chat.
// Enforces JWT verification, room ownership checks, and DB-first persistence.

import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import prisma from '../config/prismaClient.js';
import { isEnvSuperAdmin } from '../middlewares/adminMiddleware.js';
import {
  assertConversationAccess,
  canUserAccessSupportInbox,
  formatConversation,
  markConversationRead,
  sendMessage,
} from '../services/supportChat.service.js';

let ioInstance = null;
// Map<userId, Set<socketId>>
const onlineSockets = new Map();

export function getOnlineUserIds() {
  return new Set(onlineSockets.keys());
}

export function isUserOnline(userId) {
  const set = onlineSockets.get(userId);
  return Boolean(set && set.size > 0);
}

function addOnlineSocket(userId, socketId) {
  if (!onlineSockets.has(userId)) {
    onlineSockets.set(userId, new Set());
  }
  onlineSockets.get(userId).add(socketId);
}

function removeOnlineSocket(userId, socketId) {
  const set = onlineSockets.get(userId);
  if (!set) return;
  set.delete(socketId);
  if (set.size === 0) {
    onlineSockets.delete(userId);
  }
}

export function getIO() {
  return ioInstance;
}

export function emitSupportMessage({ message, conversation }) {
  if (!ioInstance || !conversation) return;
  const onlineIds = getOnlineUserIds();

  // Only deliver internal notes to staff inbox / staff viewers
  if (message.isInternalNote) {
    ioInstance.to('staff:inbox').emit('chat:message:new', {
      message,
      conversation: formatConversation(conversation, { onlineUserIds: onlineIds, viewerIsStaff: true }),
    });
    return;
  }

  ioInstance.to(`conv:${conversation.id}`).emit('chat:message:new', {
    message,
    conversation: formatConversation(conversation, { onlineUserIds: onlineIds, viewerIsStaff: false }),
  });

  ioInstance.to('staff:inbox').emit('chat:conversation:updated', {
    conversation: formatConversation(conversation, { onlineUserIds: onlineIds, viewerIsStaff: true }),
    latestMessage: message,
  });
}

export function emitConversationUpdate(conversation, eventName = 'chat:conversation:updated') {
  if (!ioInstance || !conversation) return;
  const onlineIds = getOnlineUserIds();
  ioInstance.to('staff:inbox').emit(eventName, {
    conversation: formatConversation(conversation, { onlineUserIds: onlineIds, viewerIsStaff: true }),
  });
  ioInstance.to(`conv:${conversation.id}`).emit(eventName, {
    conversation: formatConversation(conversation, { onlineUserIds: onlineIds, viewerIsStaff: false }),
  });
}

export function emitReadReceipt({ conversation, readerRole, readAt }) {
  if (!ioInstance || !conversation) return;
  const onlineIds = getOnlineUserIds();
  ioInstance.to(`conv:${conversation.id}`).emit('chat:read:updated', {
    conversationId: conversation.id,
    readerRole,
    readAt,
    customerUnreadCount: conversation.customerUnreadCount,
    staffUnreadCount: conversation.staffUnreadCount,
  });
  ioInstance.to('staff:inbox').emit('chat:conversation:updated', {
    conversation: formatConversation(conversation, { onlineUserIds: onlineIds, viewerIsStaff: true }),
  });
}

export function initSocketServer(httpServer, { allowedOrigins = new Set() } = {}) {
  const io = new Server(httpServer, {
    path: '/socket.io',
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const normalized = String(origin).trim().replace(/\/+$/, '');
        if (
          allowedOrigins.has(normalized) ||
          /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized)
        ) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by Socket.IO CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 20000,
    pingInterval: 25000,
  });

  // Strict JWT Authentication Middleware on every Socket connection
  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization || '';
      const rawToken =
        socket.handshake.auth?.token ||
        (authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null);

      if (!rawToken) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(rawToken, process.env.JWT_SECRET);
      const user = await prisma.user.findUnique({
        where: { id: decoded.id },
        select: {
          id: true,
          name: true,
          email: true,
          avatar: true,
          role: true,
          isActive: true,
          canAccessSupportChat: true,
          wholesaleApplication: { select: { status: true } },
        },
      });

      if (!user || !user.isActive) {
        return next(new Error('Account inactive or not found'));
      }

      socket.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        avatar: user.avatar || null,
        role: user.role,
        isSuperAdmin: isEnvSuperAdmin(user),
        isActive: user.isActive,
        canAccessSupportChat: user.canAccessSupportChat !== false,
        wholesaleStatus: user.wholesaleApplication?.status || null,
      };
      return next();
    } catch {
      return next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    const isStaff = canUserAccessSupportInbox(user);

    addOnlineSocket(user.id, socket.id);
    socket.join(`user:${user.id}`);

    if (isStaff) {
      socket.join('staff:inbox');
      io.to('staff:inbox').emit('chat:presence', {
        userId: user.id,
        isOnline: true,
        isStaff: true,
      });
    } else {
      io.to('staff:inbox').emit('chat:presence', {
        userId: user.id,
        isOnline: true,
        isStaff: false,
      });
    }

    // Join a conversation room only after strict server-side authorization
    socket.on('chat:join', async (payload, ack) => {
      try {
        const conversationId = parseInt(payload?.conversationId, 10);
        const { conversation } = await assertConversationAccess(conversationId, user);
        socket.join(`conv:${conversation.id}`);
        if (typeof ack === 'function') {
          ack({ ok: true, conversationId: conversation.id });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({ ok: false, statusCode: err.statusCode || 403, error: err.message });
        }
      }
    });

    socket.on('chat:leave', (payload) => {
      const conversationId = parseInt(payload?.conversationId, 10);
      if (Number.isInteger(conversationId) && conversationId > 0) {
        socket.leave(`conv:${conversationId}`);
      }
    });

    socket.on('chat:message', async (payload, ack) => {
      try {
        const result = await sendMessage({
          conversationId: payload?.conversationId,
          user,
          message: payload?.message,
          attachment: payload?.attachment || null,
          clientMessageId: payload?.clientMessageId || null,
          isInternalNote: payload?.isInternalNote || false,
        });
        if (!result.isDuplicate) {
          emitSupportMessage(result);
        }
        if (typeof ack === 'function') {
          ack({ ok: true, message: result.message, isDuplicate: result.isDuplicate });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({ ok: false, statusCode: err.statusCode || 400, error: err.message });
        }
      }
    });

    socket.on('chat:read', async (payload, ack) => {
      try {
        const result = await markConversationRead(payload?.conversationId, user);
        emitReadReceipt(result);
        if (typeof ack === 'function') {
          ack({ ok: true });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({ ok: false, statusCode: err.statusCode || 403, error: err.message });
        }
      }
    });

    socket.on('chat:typing', async (payload) => {
      try {
        const conversationId = parseInt(payload?.conversationId, 10);
        if (!Number.isInteger(conversationId) || conversationId <= 0) return;
        await assertConversationAccess(conversationId, user);
        socket.to(`conv:${conversationId}`).emit('chat:typing', {
          conversationId,
          userId: user.id,
          name: user.name,
          isStaff,
          isTyping: Boolean(payload?.isTyping),
        });
      } catch {
        // Ignore unauthorized typing events silently
      }
    });

    socket.on('disconnect', () => {
      removeOnlineSocket(user.id, socket.id);
      if (!isUserOnline(user.id)) {
        io.to('staff:inbox').emit('chat:presence', {
          userId: user.id,
          isOnline: false,
          isStaff,
        });
      }
    });
  });

  ioInstance = io;
  return io;
}
