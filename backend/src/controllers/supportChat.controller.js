// backend/src/controllers/supportChat.controller.js
// REST controller for ClothMart real-time live chat & multi-admin customer support.

import path from 'path';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import {
  assignConversation,
  claimConversation,
  formatConversation,
  getConversationMessages,
  getOrCreateCustomerConversation,
  getStaffUnreadSummary,
  listConversations,
  listSupportStaff,
  markConversationRead,
  sendMessage,
  updateConversationStatus,
  updateStaffSupportPermission,
  assertConversationAccess,
} from '../services/supportChat.service.js';
import {
  emitConversationUpdate,
  emitReadReceipt,
  emitSupportMessage,
  getOnlineUserIds,
} from '../realtime/socketServer.js';
import { isCloudinaryConfigured, uploadFileToCloudinary } from '../services/cloudinaryUpload.service.js';

export const getMyConversation = async (req, res, next) => {
  try {
    const portalHint = req.query.portal === 'WHOLESALE' ? 'WHOLESALE' : 'RETAIL';
    const conversation = await getOrCreateCustomerConversation(req.user, portalHint);
    const onlineUserIds = getOnlineUserIds();
    return sendSuccess(
      res,
      formatConversation(conversation, { onlineUserIds, viewerIsStaff: false }),
      'Conversation retrieved.'
    );
  } catch (err) {
    next(err);
  }
};

export const listStaffConversations = async (req, res, next) => {
  try {
    const { filter = 'all', search = '', portal = 'ALL', page = 1, limit = 30 } = req.query;
    const result = await listConversations(req.user, { filter, search, portal, page, limit });
    const onlineUserIds = getOnlineUserIds();
    return sendSuccess(res, {
      conversations: result.conversations.map((c) =>
        formatConversation(c, { onlineUserIds, viewerIsStaff: true })
      ),
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
};

export const getUnreadSummary = async (req, res, next) => {
  try {
    const summary = await getStaffUnreadSummary(req.user);
    return sendSuccess(res, summary);
  } catch (err) {
    next(err);
  }
};

export const getSupportStaffList = async (req, res, next) => {
  try {
    const onlineUserIds = getOnlineUserIds();
    const staff = await listSupportStaff(req.user, { onlineUserIds });
    return sendSuccess(res, staff);
  } catch (err) {
    next(err);
  }
};

export const setStaffPermission = async (req, res, next) => {
  try {
    const { canAccessSupportChat } = req.body || {};
    const updated = await updateStaffSupportPermission(
      req.params.staffId,
      canAccessSupportChat,
      req.user
    );
    return sendSuccess(res, updated, 'Support chat permission updated.');
  } catch (err) {
    next(err);
  }
};

export const getMessages = async (req, res, next) => {
  try {
    const { cursor, limit = 50 } = req.query;
    const data = await getConversationMessages(req.params.id, req.user, { cursor, limit });
    return sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
};

export const postMessage = async (req, res, next) => {
  try {
    const { message = '', attachment = null, clientMessageId = null, isInternalNote = false } =
      req.body || {};

    const result = await sendMessage({
      conversationId: req.params.id,
      user: req.user,
      message,
      attachment,
      clientMessageId,
      isInternalNote,
    });

    if (!result.isDuplicate) {
      emitSupportMessage(result);
    }

    const onlineUserIds = getOnlineUserIds();
    return sendSuccess(
      res,
      {
        message: result.message,
        conversation: formatConversation(result.conversation, {
          onlineUserIds,
          viewerIsStaff: result.isStaff,
        }),
        isDuplicate: result.isDuplicate,
      },
      result.isDuplicate ? 'Message already delivered.' : 'Message sent.',
      result.isDuplicate ? 200 : 201
    );
  } catch (err) {
    next(err);
  }
};

export const markRead = async (req, res, next) => {
  try {
    const result = await markConversationRead(req.params.id, req.user);
    emitReadReceipt(result);
    const onlineUserIds = getOnlineUserIds();
    return sendSuccess(res, {
      conversation: formatConversation(result.conversation, {
        onlineUserIds,
        viewerIsStaff: result.readerRole === 'STAFF',
      }),
      readAt: result.readAt,
    });
  } catch (err) {
    next(err);
  }
};

export const uploadAttachment = async (req, res, next) => {
  try {
    await assertConversationAccess(req.params.id, req.user);
    const file = req.file;
    if (!file) return sendError(res, 'No attachment file provided.', 400);

    const ext = path.extname(file.originalname || '').toLowerCase();
    const isImage = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext);
    let url = `/api/uploads/support/${file.filename}`;

    if (isImage && isCloudinaryConfigured()) {
      try {
        url = await uploadFileToCloudinary(file, 'clothmart/support');
      } catch {
        // Fallback to local URL in development if Cloudinary fails
        if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
          throw new Error('Failed to upload image attachment. Please try again.');
        }
      }
    }

    return sendSuccess(
      res,
      {
        url,
        name: file.originalname || file.filename,
        type: file.mimetype || 'application/octet-stream',
        size: file.size || 0,
      },
      'Attachment uploaded.',
      201
    );
  } catch (err) {
    next(err);
  }
};

export const claim = async (req, res, next) => {
  try {
    const conversation = await claimConversation(req.params.id, req.user);
    emitConversationUpdate(conversation, 'chat:assignment:updated');
    const onlineUserIds = getOnlineUserIds();
    return sendSuccess(
      res,
      formatConversation(conversation, { onlineUserIds, viewerIsStaff: true }),
      'Conversation claimed successfully.'
    );
  } catch (err) {
    next(err);
  }
};

export const assign = async (req, res, next) => {
  try {
    const { moderatorId } = req.body || {};
    const conversation = await assignConversation(req.params.id, moderatorId, req.user);
    emitConversationUpdate(conversation, 'chat:assignment:updated');
    const onlineUserIds = getOnlineUserIds();
    return sendSuccess(
      res,
      formatConversation(conversation, { onlineUserIds, viewerIsStaff: true }),
      'Conversation assignment updated.'
    );
  } catch (err) {
    next(err);
  }
};

export const changeStatus = async (req, res, next) => {
  try {
    const { status } = req.body || {};
    const conversation = await updateConversationStatus(req.params.id, status, req.user);
    emitConversationUpdate(conversation, 'chat:status:updated');
    const onlineUserIds = getOnlineUserIds();
    return sendSuccess(
      res,
      formatConversation(conversation, { onlineUserIds, viewerIsStaff: true }),
      `Conversation marked as ${status}.`
    );
  } catch (err) {
    next(err);
  }
};
