// backend/src/services/returnSupport.service.js
import prisma from '../config/prismaClient.js';

// ── Return / Exchange Requests ────────────────────────────────────────
export const createReturnRequest = async (userId, payload) => {
  const orderId = Number(payload.orderId);
  const orderItemId = payload.orderItemId ? Number(payload.orderItemId) : null;
  const type = payload.type === 'RETURN' ? 'RETURN' : 'EXCHANGE';
  const reason = String(payload.reason || '').trim();
  const description = String(payload.description || '').trim();
  const images = Array.isArray(payload.images)
    ? payload.images.filter((u) => typeof u === 'string' && u.trim()).slice(0, 4)
    : [];

  if (!orderId || reason.length < 3 || description.length < 5) {
    const err = new Error('Order ID, reason, and description (min 5 chars) are required.');
    err.statusCode = 400;
    throw err;
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!order || order.userId !== Number(userId)) {
    const err = new Error('Order not found or does not belong to your account.');
    err.statusCode = 404;
    throw err;
  }
  if (!['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'].includes(order.status)) {
    const err = new Error('Only confirmed, shipped, or delivered orders are eligible for return/exchange requests.');
    err.statusCode = 400;
    throw err;
  }

  const reqRecord = await prisma.returnRequest.create({
    data: {
      orderId,
      orderItemId,
      userId: Number(userId),
      type,
      reason,
      description,
      images,
      status: 'PENDING',
    },
    include: {
      order: { select: { id: true, status: true, deliveryStatus: true, totalAmount: true } },
      orderItem: { select: { id: true, productName: true, variantSize: true, variantColor: true, quantity: true } },
    },
  });

  // Notify admins
  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { id: true } });
  if (admins.length) {
    await prisma.notification.createMany({
      data: admins.map((a) => ({
        userId: a.id,
        title: `New ${type} Request (#${reqRecord.id})`,
        message: `Customer submitted a ${type.toLowerCase()} request for Order #${orderId}: ${reason}`,
        type: 'ORDER_UPDATE',
      })),
    });
  }

  return reqRecord;
};

export const getMyReturnRequests = async (userId) => {
  return prisma.returnRequest.findMany({
    where: { userId: Number(userId) },
    orderBy: { createdAt: 'desc' },
    include: {
      order: { select: { id: true, status: true, deliveryStatus: true, totalAmount: true, createdAt: true } },
      orderItem: { select: { id: true, productName: true, variantSize: true, variantColor: true, quantity: true } },
    },
  });
};

export const adminListReturnRequests = async (status) => {
  return prisma.returnRequest.findMany({
    where: status && status !== 'ALL' ? { status } : {},
    orderBy: { createdAt: 'desc' },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      order: { select: { id: true, orderType: true, status: true, deliveryStatus: true, totalAmount: true } },
      orderItem: { select: { id: true, productName: true, variantSize: true, variantColor: true, quantity: true } },
    },
  });
};

export const adminUpdateReturnRequest = async (id, { status, adminNote, resolution }) => {
  const rid = Number(id);
  if (!['PENDING', 'APPROVED', 'REJECTED', 'COMPLETED'].includes(status)) {
    const err = new Error('Invalid return request status.');
    err.statusCode = 400;
    throw err;
  }

  const updated = await prisma.returnRequest.update({
    where: { id: rid },
    data: {
      status,
      ...(adminNote !== undefined ? { adminNote: String(adminNote || '').trim() || null } : {}),
      ...(resolution !== undefined ? { resolution: String(resolution || '').trim() || null } : {}),
    },
  });

  await prisma.notification.create({
    data: {
      userId: updated.userId,
      title: `${updated.type} Request #${updated.id} ${status}`,
      message: resolution || adminNote || `Your ${updated.type.toLowerCase()} request for Order #${updated.orderId} is now ${status}.`,
      type: 'ORDER_UPDATE',
    },
  });

  return updated;
};

// ── Support Tickets ──────────────────────────────────────────────────
export const createSupportTicket = async (userId, payload) => {
  const name = String(payload.name || '').trim();
  const email = String(payload.email || '').trim();
  const phone = payload.phone ? String(payload.phone).trim() : null;
  const subject = String(payload.subject || '').trim();
  const message = String(payload.message || '').trim();
  const orderRef = payload.orderRef ? String(payload.orderRef).trim() : null;

  if (name.length < 2 || !email.includes('@') || subject.length < 3 || message.length < 5) {
    const err = new Error('Name, valid email, subject, and message (min 5 chars) are required.');
    err.statusCode = 400;
    throw err;
  }

  const ticket = await prisma.supportTicket.create({
    data: {
      userId: userId ? Number(userId) : null,
      name,
      email,
      phone,
      subject,
      message,
      orderRef,
      status: 'OPEN',
    },
  });

  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { id: true } });
  if (admins.length) {
    await prisma.notification.createMany({
      data: admins.map((a) => ({
        userId: a.id,
        title: `New Support Ticket #${ticket.id}`,
        message: `${name}: ${subject}`,
        type: 'SYSTEM',
      })),
    });
  }

  return ticket;
};

export const getMySupportTickets = async (userId) => {
  return prisma.supportTicket.findMany({
    where: { userId: Number(userId) },
    orderBy: { createdAt: 'desc' },
  });
};

export const adminListSupportTickets = async (status) => {
  return prisma.supportTicket.findMany({
    where: status && status !== 'ALL' ? { status } : {},
    orderBy: { createdAt: 'desc' },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
};

export const adminUpdateSupportTicket = async (id, { status, adminReply }) => {
  const tid = Number(id);
  if (!['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(status)) {
    const err = new Error('Invalid ticket status.');
    err.statusCode = 400;
    throw err;
  }

  const updated = await prisma.supportTicket.update({
    where: { id: tid },
    data: {
      status,
      ...(adminReply !== undefined ? { adminReply: String(adminReply || '').trim() || null } : {}),
    },
  });

  if (updated.userId) {
    await prisma.notification.create({
      data: {
        userId: updated.userId,
        title: `Support Ticket #${updated.id} Updated`,
        message: adminReply || `Your support ticket "${updated.subject}" status is now ${status}.`,
        type: 'SYSTEM',
      },
    });
  }

  return updated;
};

// ── Newsletter ───────────────────────────────────────────────────────
export const subscribeNewsletter = async (emailRaw) => {
  const email = String(emailRaw || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const err = new Error('Please enter a valid email address.');
    err.statusCode = 400;
    throw err;
  }

  const existing = await prisma.newsletterSubscriber.findUnique({ where: { email } });
  if (existing && existing.isActive) {
    return { alreadySubscribed: true, subscriber: existing, message: 'You are already subscribed to ClothMart updates!' };
  }

  const subscriber = await prisma.newsletterSubscriber.upsert({
    where: { email },
    create: { email, isActive: true },
    update: { isActive: true },
  });
  return { alreadySubscribed: false, subscriber, message: 'Thank you for subscribing to ClothMart updates!' };
};

export const adminListNewsletterSubscribers = async () => {
  return prisma.newsletterSubscriber.findMany({
    orderBy: { createdAt: 'desc' },
  });
};
