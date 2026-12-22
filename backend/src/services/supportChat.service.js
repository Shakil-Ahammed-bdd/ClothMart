// backend/src/services/supportChat.service.js
// Core business logic for ClothMart real-time live chat & multi-admin customer support.
// Enforces strict role-based authorization, actual authenticated sender identity,
// idempotent message persistence, internal note privacy, and atomic assignment handling.

import prisma from '../config/prismaClient.js';
import { isEnvSuperAdmin } from '../middlewares/adminMiddleware.js';

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  avatar: true,
  role: true,
  isActive: true,
  canAccessSupportChat: true,
  wholesaleApplication: {
    select: { status: true, businessName: true },
  },
};

const CONVERSATION_INCLUDE = {
  customer: { select: USER_PUBLIC_SELECT },
  assignedModerator: {
    select: {
      id: true,
      name: true,
      email: true,
      avatar: true,
      role: true,
      isActive: true,
      canAccessSupportChat: true,
    },
  },
};

const VALID_STATUSES = new Set(['OPEN', 'PENDING', 'RESOLVED', 'CLOSED']);

export function isMainAdminUser(user) {
  return Boolean(user && user.role === 'ADMIN' && isEnvSuperAdmin(user));
}

export function canUserAccessSupportInbox(user) {
  if (!user || !user.isActive || user.role !== 'ADMIN') return false;
  if (isMainAdminUser(user)) return true;
  return user.canAccessSupportChat !== false;
}

export function getParticipantRoleForUser(user) {
  if (isMainAdminUser(user)) return 'MAIN_ADMIN';
  if (user?.role === 'ADMIN') return 'MODERATOR';
  return 'CUSTOMER';
}

export function getSenderRoleLabel(senderRole) {
  if (senderRole === 'MAIN_ADMIN') return 'Main Admin';
  if (senderRole === 'MODERATOR') return 'Support Moderator';
  return 'Customer';
}

export function makeHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function formatUserSummary(user) {
  if (!user) return null;
  const mainAdmin = isMainAdminUser(user);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatar: user.avatar || null,
    role: user.role,
    isMainAdmin: mainAdmin,
    supportRole: mainAdmin ? 'MAIN_ADMIN' : user.role === 'ADMIN' ? 'MODERATOR' : 'CUSTOMER',
    supportRoleLabel: mainAdmin
      ? 'Main Admin'
      : user.role === 'ADMIN'
        ? 'Support Moderator'
        : user.role === 'WHOLESALE_CUSTOMER'
          ? 'Wholesale Customer'
          : 'Retail Customer',
    isActive: user.isActive,
    canAccessSupportChat: user.canAccessSupportChat !== false,
    businessName: user.wholesaleApplication?.businessName || null,
  };
}

export function formatConversation(conv, { onlineUserIds = new Set(), viewerIsStaff = false } = {}) {
  if (!conv) return null;
  return {
    id: conv.id,
    customerId: conv.customerId,
    assignedModeratorId: conv.assignedModeratorId,
    status: conv.status,
    portal: conv.portal,
    lastMessageAt: conv.lastMessageAt,
    lastMessagePreview: conv.lastMessagePreview || '',
    lastMessageSenderId: conv.lastMessageSenderId,
    customerUnreadCount: conv.customerUnreadCount,
    staffUnreadCount: conv.staffUnreadCount,
    resolvedAt: conv.resolvedAt,
    closedAt: conv.closedAt,
    createdAt: conv.createdAt,
    updatedAt: conv.updatedAt,
    customer: conv.customer
      ? {
          ...formatUserSummary(conv.customer),
          isOnline: onlineUserIds.has(conv.customer.id),
        }
      : null,
    assignedModerator: conv.assignedModerator
      ? {
          ...formatUserSummary(conv.assignedModerator),
          isOnline: onlineUserIds.has(conv.assignedModerator.id),
        }
      : null,
    unreadCount: viewerIsStaff ? conv.staffUnreadCount : conv.customerUnreadCount,
  };
}

export function formatMessage(msg) {
  if (!msg) return null;
  return {
    id: msg.id,
    conversationId: msg.conversationId,
    senderId: msg.senderId,
    senderRole: msg.senderRole,
    senderRoleLabel: getSenderRoleLabel(msg.senderRole),
    senderName: msg.senderName,
    senderAvatar: msg.senderAvatar || null,
    messageType: msg.messageType,
    message: msg.message,
    attachmentUrl: msg.attachmentUrl || null,
    attachmentName: msg.attachmentName || null,
    attachmentType: msg.attachmentType || null,
    attachmentSize: msg.attachmentSize || null,
    clientMessageId: msg.clientMessageId || null,
    isInternalNote: Boolean(msg.isInternalNote),
    isReadByCustomer: Boolean(msg.isReadByCustomer),
    isReadByStaff: Boolean(msg.isReadByStaff),
    readByCustomerAt: msg.readByCustomerAt || null,
    readByStaffAt: msg.readByStaffAt || null,
    createdAt: msg.createdAt,
  };
}

/**
 * Ensures every authenticated customer gets one persistent private conversation.
 */
export async function getOrCreateCustomerConversation(user, portalHint = 'RETAIL') {
  if (!user?.id) throw makeHttpError('Authentication required.', 401);

  const normalizedPortal =
    user.role === 'WHOLESALE_CUSTOMER' && user.wholesaleStatus === 'APPROVED'
      ? 'WHOLESALE'
      : portalHint === 'WHOLESALE' && user.role === 'WHOLESALE_CUSTOMER'
        ? 'WHOLESALE'
        : 'RETAIL';

  const existing = await prisma.supportConversation.findUnique({
    where: { customerId: user.id },
    include: CONVERSATION_INCLUDE,
  });
  if (existing) return existing;

  const created = await prisma.supportConversation.upsert({
    where: { customerId: user.id },
    update: {},
    create: {
      customerId: user.id,
      portal: normalizedPortal,
      status: 'OPEN',
      participants: {
        create: {
          userId: user.id,
          participantRole: 'CUSTOMER',
        },
      },
    },
    include: CONVERSATION_INCLUDE,
  });
  return created;
}

/**
 * Checks whether `user` is authorized to read/access `conversation`.
 * Customers can ONLY access their own conversation.
 */
export async function assertConversationAccess(conversationId, user) {
  const id = parseInt(conversationId, 10);
  if (!Number.isInteger(id) || id <= 0) {
    throw makeHttpError('Invalid conversation ID.', 400);
  }
  const conv = await prisma.supportConversation.findUnique({
    where: { id },
    include: CONVERSATION_INCLUDE,
  });
  if (!conv) {
    throw makeHttpError('Conversation not found.', 404);
  }

  const isStaff = canUserAccessSupportInbox(user);
  const isOwner = conv.customerId === user.id;

  if (!isStaff && !isOwner) {
    throw makeHttpError('Access denied. You can only access your own conversation.', 403);
  }

  return { conversation: conv, isStaff, isOwner };
}

export async function getConversationMessages(conversationId, user, { cursor, limit = 50 } = {}) {
  const { isStaff } = await assertConversationAccess(conversationId, user);
  const take = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100);
  const where = {
    conversationId: parseInt(conversationId, 10),
    // Customers must NEVER see internal staff notes
    ...(isStaff ? {} : { isInternalNote: false }),
    ...(cursor ? { id: { lt: parseInt(cursor, 10) } } : {}),
  };

  const rows = await prisma.supportMessage.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: take + 1,
  });

  const hasMore = rows.length > take;
  const page = hasMore ? rows.slice(0, take) : rows;
  // Return oldest → newest for display
  page.reverse();

  return {
    messages: page.map(formatMessage),
    hasMore,
    nextCursor: hasMore && page.length > 0 ? page[0].id : null,
  };
}

/**
 * Persists a message in PostgreSQL before broadcasting.
 * Always derives sender identity from the authenticated DB user record.
 * Handles idempotency via clientMessageId.
 */
export async function sendMessage({
  conversationId,
  user,
  message = '',
  attachment = null,
  clientMessageId = null,
  isInternalNote = false,
}) {
  const { conversation, isStaff } = await assertConversationAccess(conversationId, user);

  const trimmed = typeof message === 'string' ? message.trim() : '';
  const hasAttachment = Boolean(attachment?.url);
  if (!trimmed && !hasAttachment) {
    throw makeHttpError('Message text or attachment is required.', 400);
  }
  if (trimmed.length > 4000) {
    throw makeHttpError('Message exceeds maximum length of 4000 characters.', 400);
  }

  // Customers can NEVER create internal notes
  const finalInternalNote = isStaff && Boolean(isInternalNote);
  const cleanClientMessageId =
    typeof clientMessageId === 'string' && clientMessageId.trim().length > 0
      ? clientMessageId.trim().slice(0, 120)
      : null;

  // Idempotency check before insert
  if (cleanClientMessageId) {
    const duplicate = await prisma.supportMessage.findUnique({
      where: { clientMessageId: cleanClientMessageId },
    });
    if (duplicate) {
      return {
        message: formatMessage(duplicate),
        conversation,
        isDuplicate: true,
        isStaff,
      };
    }
  }

  // Fetch authoritative sender identity from DB
  const senderRecord = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, name: true, email: true, avatar: true, role: true },
  });
  if (!senderRecord) {
    throw makeHttpError('Sender account no longer exists.', 401);
  }

  const senderRole = getParticipantRoleForUser(user);
  const senderName = senderRecord.name || (isStaff ? 'ClothMart Support' : 'Customer');
  const senderAvatar = senderRecord.avatar || null;
  const now = new Date();
  const previewText = finalInternalNote
    ? `[Internal note] ${trimmed.slice(0, 90)}`
    : trimmed
      ? trimmed.slice(0, 110)
      : attachment?.name
        ? `📎 ${attachment.name}`
        : 'Attachment';

  try {
    const result = await prisma.$transaction(async (tx) => {
      const createdMessage = await tx.supportMessage.create({
        data: {
          conversationId: conversation.id,
          senderId: senderRecord.id,
          senderRole,
          senderName,
          senderAvatar,
          messageType: hasAttachment ? 'ATTACHMENT' : 'TEXT',
          message: trimmed,
          attachmentUrl: attachment?.url || null,
          attachmentName: attachment?.name || null,
          attachmentType: attachment?.type || null,
          attachmentSize: attachment?.size || null,
          clientMessageId: cleanClientMessageId,
          isInternalNote: finalInternalNote,
          isReadByCustomer: !isStaff,
          isReadByStaff: isStaff,
          readByCustomerAt: !isStaff ? now : null,
          readByStaffAt: isStaff ? now : null,
        },
      });

      // Ensure sender is recorded as a participant
      await tx.supportConversationParticipant.upsert({
        where: {
          conversationId_userId: {
            conversationId: conversation.id,
            userId: senderRecord.id,
          },
        },
        update: { lastReadAt: now },
        create: {
          conversationId: conversation.id,
          userId: senderRecord.id,
          participantRole: senderRole,
          lastReadAt: now,
        },
      });

      const updateData = {
        lastMessageAt: now,
        lastMessagePreview: finalInternalNote ? conversation.lastMessagePreview : previewText,
        lastMessageSenderId: finalInternalNote ? conversation.lastMessageSenderId : senderRecord.id,
      };

      if (!finalInternalNote) {
        if (isStaff) {
          updateData.customerUnreadCount = { increment: 1 };
          // Keep open if resolved? Leave open when staff replies
          if (conversation.status === 'CLOSED') {
            updateData.status = 'OPEN';
            updateData.closedAt = null;
            updateData.closedById = null;
          }
        } else {
          updateData.staffUnreadCount = { increment: 1 };
          // Auto-reopen resolved/closed conversations when customer sends a new message
          if (conversation.status === 'RESOLVED' || conversation.status === 'CLOSED') {
            updateData.status = 'OPEN';
            updateData.resolvedAt = null;
            updateData.resolvedById = null;
            updateData.closedAt = null;
            updateData.closedById = null;
          }
        }
      }

      const updatedConv = await tx.supportConversation.update({
        where: { id: conversation.id },
        data: updateData,
        include: CONVERSATION_INCLUDE,
      });

      return { createdMessage, updatedConv };
    });

    return {
      message: formatMessage(result.createdMessage),
      conversation: result.updatedConv,
      isDuplicate: false,
      isStaff,
    };
  } catch (err) {
    // Handle concurrent duplicate clientMessageId safely
    if (err.code === 'P2002' && cleanClientMessageId) {
      const existing = await prisma.supportMessage.findUnique({
        where: { clientMessageId: cleanClientMessageId },
      });
      if (existing) {
        return {
          message: formatMessage(existing),
          conversation,
          isDuplicate: true,
          isStaff,
        };
      }
    }
    throw err;
  }
}

export async function markConversationRead(conversationId, user) {
  const { conversation, isStaff } = await assertConversationAccess(conversationId, user);
  const now = new Date();

  const updatedConv = await prisma.$transaction(async (tx) => {
    if (isStaff) {
      await tx.supportMessage.updateMany({
        where: {
          conversationId: conversation.id,
          isReadByStaff: false,
        },
        data: {
          isReadByStaff: true,
          readByStaffAt: now,
        },
      });
      return tx.supportConversation.update({
        where: { id: conversation.id },
        data: { staffUnreadCount: 0 },
        include: CONVERSATION_INCLUDE,
      });
    }

    await tx.supportMessage.updateMany({
      where: {
        conversationId: conversation.id,
        isInternalNote: false,
        isReadByCustomer: false,
      },
      data: {
        isReadByCustomer: true,
        readByCustomerAt: now,
      },
    });
    return tx.supportConversation.update({
      where: { id: conversation.id },
      data: { customerUnreadCount: 0 },
      include: CONVERSATION_INCLUDE,
    });
  });

  return {
    conversation: updatedConv,
    readerRole: isStaff ? 'STAFF' : 'CUSTOMER',
    readAt: now.toISOString(),
  };
}

export async function listConversations(
  user,
  { filter = 'all', search = '', portal = 'ALL', page = 1, limit = 30 } = {}
) {
  if (!canUserAccessSupportInbox(user)) {
    throw makeHttpError('Access denied. You do not have permission to access the Support Inbox.', 403);
  }

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const take = Math.min(Math.max(parseInt(limit, 10) || 30, 1), 100);
  const skip = (pageNum - 1) * take;

  const where = {};
  switch (filter) {
    case 'unassigned':
      where.assignedModeratorId = null;
      where.status = { in: ['OPEN', 'PENDING'] };
      break;
    case 'assigned_to_me':
      where.assignedModeratorId = user.id;
      break;
    case 'open':
      where.status = 'OPEN';
      break;
    case 'pending':
      where.status = 'PENDING';
      break;
    case 'resolved':
      where.status = 'RESOLVED';
      break;
    case 'closed':
      where.status = 'CLOSED';
      break;
    default:
      break;
  }

  if (portal === 'RETAIL' || portal === 'WHOLESALE') {
    where.portal = portal;
  }

  const q = typeof search === 'string' ? search.trim() : '';
  if (q) {
    where.customer = {
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
      ],
    };
  }

  const [rows, total] = await Promise.all([
    prisma.supportConversation.findMany({
      where,
      include: CONVERSATION_INCLUDE,
      orderBy: [{ lastMessageAt: 'desc' }],
      skip,
      take,
    }),
    prisma.supportConversation.count({ where }),
  ]);

  return {
    conversations: rows,
    pagination: {
      page: pageNum,
      limit: take,
      total,
      pages: Math.max(1, Math.ceil(total / take)),
    },
  };
}

export async function getStaffUnreadSummary(user) {
  if (!canUserAccessSupportInbox(user)) {
    return { totalUnreadConversations: 0, totalUnreadMessages: 0, unassignedOpen: 0 };
  }
  const [unreadAgg, unreadConvs, unassignedOpen, assignedToMe] = await Promise.all([
    prisma.supportConversation.aggregate({
      _sum: { staffUnreadCount: true },
    }),
    prisma.supportConversation.count({
      where: { staffUnreadCount: { gt: 0 } },
    }),
    prisma.supportConversation.count({
      where: { assignedModeratorId: null, status: { in: ['OPEN', 'PENDING'] } },
    }),
    prisma.supportConversation.count({
      where: { assignedModeratorId: user.id, status: { in: ['OPEN', 'PENDING'] } },
    }),
  ]);
  return {
    totalUnreadMessages: unreadAgg._sum.staffUnreadCount || 0,
    totalUnreadConversations: unreadConvs,
    unassignedOpen,
    assignedToMe,
  };
}

export async function listSupportStaff(user, { onlineUserIds = new Set() } = {}) {
  if (!canUserAccessSupportInbox(user)) {
    throw makeHttpError('Access denied.', 403);
  }
  const staff = await prisma.user.findMany({
    where: { role: 'ADMIN' },
    select: {
      id: true,
      name: true,
      email: true,
      avatar: true,
      role: true,
      isActive: true,
      canAccessSupportChat: true,
      _count: {
        select: {
          assignedSupportConversations: {
            where: { status: { in: ['OPEN', 'PENDING'] } },
          },
        },
      },
    },
    orderBy: [{ createdAt: 'asc' }],
  });

  return staff.map((s) => ({
    ...formatUserSummary(s),
    activeConversationsCount: s._count.assignedSupportConversations,
    isOnline: onlineUserIds.has(s.id),
  }));
}

export async function claimConversation(conversationId, user) {
  if (!canUserAccessSupportInbox(user)) {
    throw makeHttpError('Access denied. Support chat permission required.', 403);
  }
  const id = parseInt(conversationId, 10);
  if (!Number.isInteger(id) || id <= 0) throw makeHttpError('Invalid conversation ID.', 400);

  // Atomic conditional update to prevent conflicting concurrent claims
  const updatedCount = await prisma.supportConversation.updateMany({
    where: {
      id,
      OR: [{ assignedModeratorId: null }, { assignedModeratorId: user.id }],
    },
    data: { assignedModeratorId: user.id },
  });

  if (updatedCount.count === 0) {
    const exists = await prisma.supportConversation.findUnique({
      where: { id },
      include: CONVERSATION_INCLUDE,
    });
    if (!exists) throw makeHttpError('Conversation not found.', 404);
    throw makeHttpError(
      `This conversation is already assigned to ${exists.assignedModerator?.name || 'another moderator'}.`,
      409
    );
  }

  const updated = await prisma.supportConversation.findUnique({
    where: { id },
    include: CONVERSATION_INCLUDE,
  });

  await prisma.supportConversationParticipant.upsert({
    where: { conversationId_userId: { conversationId: id, userId: user.id } },
    update: {},
    create: {
      conversationId: id,
      userId: user.id,
      participantRole: getParticipantRoleForUser(user),
    },
  });

  return updated;
}

export async function assignConversation(conversationId, moderatorId, user) {
  if (!isMainAdminUser(user)) {
    throw makeHttpError('Access denied. Only the Main Admin can assign or reassign conversations.', 403);
  }
  const id = parseInt(conversationId, 10);
  if (!Number.isInteger(id) || id <= 0) throw makeHttpError('Invalid conversation ID.', 400);

  let targetId = null;
  if (moderatorId !== null && moderatorId !== undefined && moderatorId !== '') {
    targetId = parseInt(moderatorId, 10);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      throw makeHttpError('Invalid moderator ID.', 400);
    }
    const mod = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, name: true, email: true, role: true, isActive: true, canAccessSupportChat: true },
    });
    if (!mod || mod.role !== 'ADMIN' || !mod.isActive) {
      throw makeHttpError('Target moderator must be an active Admin/Moderator account.', 400);
    }
    if (!isMainAdminUser(mod) && mod.canAccessSupportChat === false) {
      throw makeHttpError('Target moderator does not currently have Support Chat permission.', 400);
    }
  }

  const updated = await prisma.supportConversation.update({
    where: { id },
    data: { assignedModeratorId: targetId },
    include: CONVERSATION_INCLUDE,
  });

  if (targetId) {
    await prisma.supportConversationParticipant.upsert({
      where: { conversationId_userId: { conversationId: id, userId: targetId } },
      update: {},
      create: {
        conversationId: id,
        userId: targetId,
        participantRole: 'MODERATOR',
      },
    });
  }

  return updated;
}

export async function updateConversationStatus(conversationId, status, user) {
  if (!canUserAccessSupportInbox(user)) {
    throw makeHttpError('Access denied. Only support staff can update conversation status.', 403);
  }
  const id = parseInt(conversationId, 10);
  const nextStatus = String(status || '').toUpperCase();
  if (!VALID_STATUSES.has(nextStatus)) {
    throw makeHttpError('Invalid status. Allowed: OPEN, PENDING, RESOLVED, CLOSED.', 400);
  }
  if (nextStatus === 'CLOSED' && !isMainAdminUser(user)) {
    throw makeHttpError('Only the Main Admin can close conversations. Moderators can mark them Resolved.', 403);
  }

  const existing = await prisma.supportConversation.findUnique({ where: { id } });
  if (!existing) throw makeHttpError('Conversation not found.', 404);
  if (existing.status === 'CLOSED' && nextStatus === 'OPEN' && !isMainAdminUser(user)) {
    throw makeHttpError('Only the Main Admin can reopen closed conversations.', 403);
  }

  const now = new Date();
  const data = { status: nextStatus };
  if (nextStatus === 'RESOLVED') {
    data.resolvedAt = now;
    data.resolvedById = user.id;
  } else if (nextStatus === 'CLOSED') {
    data.closedAt = now;
    data.closedById = user.id;
  } else if (nextStatus === 'OPEN') {
    data.resolvedAt = null;
    data.resolvedById = null;
    data.closedAt = null;
    data.closedById = null;
  }

  return prisma.supportConversation.update({
    where: { id },
    data,
    include: CONVERSATION_INCLUDE,
  });
}

export async function updateStaffSupportPermission(staffId, canAccess, user) {
  if (!isMainAdminUser(user)) {
    throw makeHttpError('Access denied. Only the Main Admin can manage support permissions.', 403);
  }
  const id = parseInt(staffId, 10);
  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true, email: true, role: true, isActive: true, canAccessSupportChat: true },
  });
  if (!target || target.role !== 'ADMIN') {
    throw makeHttpError('Support staff member not found.', 404);
  }
  if (isMainAdminUser(target)) {
    throw makeHttpError('Main Admin support access cannot be revoked.', 400);
  }

  const updated = await prisma.user.update({
    where: { id },
    data: { canAccessSupportChat: Boolean(canAccess) },
    select: {
      id: true,
      name: true,
      email: true,
      avatar: true,
      role: true,
      isActive: true,
      canAccessSupportChat: true,
    },
  });

  return formatUserSummary(updated);
}
