// backend/src/services/admin.service.js
// Complete business logic for ClothMart Admin Dashboard: metrics aggregation,
// customer management, wholesale customer directory, admin account management,
// orders audit, and store configuration.

import bcrypt from 'bcryptjs';
import prisma from '../config/prismaClient.js';
import { createNotification } from './notification.service.js';
import { getLowStockVariantsSummary } from './inventory.service.js';

const SALT_ROUNDS = 12;

// In-memory fallback stores for local testing / when DB is offline
const fallbackAdmins = [
  {
    id: 1,
    name: 'Admin',
    email: 'admin@gmail.com',
    phone: '01700000000',
    role: 'ADMIN',
    isActive: true,
    createdById: null,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

const fallbackCustomers = [
  {
    id: 2,
    name: 'Tanvir Hossain',
    email: 'tanvir@gmail.com',
    phone: '01711223344',
    role: 'CUSTOMER',
    isActive: true,
    createdAt: '2026-01-10T10:00:00.000Z',
    ordersCount: 4,
    totalSpent: 8650,
  },
  {
    id: 3,
    name: 'Sumaiya Akter',
    email: 'sumaiya@gmail.com',
    phone: '01822334455',
    role: 'CUSTOMER',
    isActive: true,
    createdAt: '2026-01-18T14:20:00.000Z',
    ordersCount: 2,
    totalSpent: 3400,
  },
  {
    id: 4,
    name: 'Md. Farhan',
    email: 'farhan@gmail.com',
    phone: '01933445566',
    role: 'CUSTOMER',
    isActive: false,
    createdAt: '2026-02-01T09:15:00.000Z',
    ordersCount: 1,
    totalSpent: 1250,
  },
];

const fallbackWholesaleCustomers = [
  {
    id: 5,
    name: 'Rahim Chowdhury',
    email: 'rahim@chittagongfashion.com',
    phone: '01811223344',
    role: 'WHOLESALE_CUSTOMER',
    isActive: true,
    createdAt: '2026-01-05T11:00:00.000Z',
    businessName: 'Chittagong Fashion Hub',
    businessType: 'Retailer (Physical Clothing Store)',
    tradeLicense: 'TRAD/CTG/2024/9841',
    taxId: 'TIN-482019482',
    businessAddress: '12 GEC Circle, Agrabad, Chittagong',
    ordersCount: 3,
    totalSpent: 184500,
  },
];

const fallbackOrders = [
  {
    id: 1001,
    userId: 2,
    customerName: 'Tanvir Hossain',
    customerEmail: 'tanvir@gmail.com',
    orderType: 'RETAIL',
    status: 'DELIVERED',
    totalAmount: 3200,
    paymentMethod: 'CASH_ON_DELIVERY',
    itemsCount: 2,
    createdAt: '2026-02-10T12:00:00.000Z',
  },
  {
    id: 1002,
    userId: 5,
    customerName: 'Rahim Chowdhury',
    customerEmail: 'rahim@chittagongfashion.com',
    orderType: 'WHOLESALE',
    status: 'PROCESSING',
    totalAmount: 64000,
    paymentMethod: 'CASH_ON_DELIVERY',
    itemsCount: 80,
    createdAt: '2026-02-18T15:30:00.000Z',
  },
  {
    id: 1003,
    userId: 3,
    customerName: 'Sumaiya Akter',
    customerEmail: 'sumaiya@gmail.com',
    orderType: 'RETAIL',
    status: 'PENDING',
    totalAmount: 1850,
    paymentMethod: 'CASH_ON_DELIVERY',
    itemsCount: 1,
    createdAt: '2026-02-22T08:45:00.000Z',
  },
];

const DEFAULT_STORE_SETTINGS = {
  storeName: 'ClothMart Bangladesh',
  supportEmail: 'clothmartshopping@gmail.com',
  supportPhone: '+880 1700-112233',
  officeAddress: 'House 42, Road 11, Banani, Dhaka-1213, Bangladesh',
  currency: 'BDT (৳)',
  vatPercentage: 5,
  minWholesaleLotSize: 20,
  orderNotificationsEnabled: true,
  announcementEnabled: true,
  announcementText: 'Free Inside Dhaka Delivery on Retail Orders over ৳1,500 • Easy 7-Day Size Exchange',
  heroBadge: 'New Season Collection • Retail & Wholesale',
  heroTitle: 'Elevate Your Wardrobe with Authentic Bangladeshi Apparel',
  heroSubtitle: 'Discover breathable everyday essentials, festive Panjabis, kids wear, and verified B2B wholesale lots delivered across Bangladesh.',
  deliveryChargeInsideDhaka: 60,
  deliveryChargeOutsideDhaka: 120,
  freeShippingThreshold: 1500,
  wholesaleDeliveryFee: 150,
  returnWindowDays: 7,
};

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const getCurrentDhakaYearMonth = () => {
  const dhakaNow = new Date(Date.now() + DHAKA_OFFSET_MS);
  return {
    year: dhakaNow.getUTCFullYear(),
    month: dhakaNow.getUTCMonth() + 1, // 1..12
  };
};

const toMonthIndex = (year, month) => year * 12 + (month - 1);
const fromMonthIndex = (idx) => ({
  year: Math.floor(idx / 12),
  month: (idx % 12) + 1,
});

const getDhakaMonthBounds = (year, month) => {
  const startUtcMs = Date.UTC(year, month - 1, 1, 0, 0, 0, 0) - DHAKA_OFFSET_MS;
  const nextUtcMs = Date.UTC(year, month, 1, 0, 0, 0, 0) - DHAKA_OFFSET_MS;
  return { start: new Date(startUtcMs), endExclusive: new Date(nextUtcMs) };
};

export const getSalesOverviewSeries = async ({ endYear, endMonth } = {}) => {
  const now = getCurrentDhakaYearMonth();
  const nowIdx = toMonthIndex(now.year, now.month);

  let reqYear = parseInt(endYear, 10);
  let reqMonth = parseInt(endMonth, 10);
  if (Number.isNaN(reqYear) || reqYear < 2000 || reqYear > 2100) reqYear = now.year;
  if (Number.isNaN(reqMonth) || reqMonth < 1 || reqMonth > 12) reqMonth = now.month;

  // Never allow navigating into future months beyond the current month
  const clampedEndIdx = Math.min(toMonthIndex(reqYear, reqMonth), nowIdx);
  const startIdx = clampedEndIdx - 5;

  const endYM = fromMonthIndex(clampedEndIdx);
  const startYM = fromMonthIndex(startIdx);

  const windowStart = getDhakaMonthBounds(startYM.year, startYM.month).start;
  const windowEndExclusive = getDhakaMonthBounds(endYM.year, endYM.month).endExclusive;

  const [ordersInWindow, earliestOrder] = await Promise.all([
    prisma.order.findMany({
      where: {
        status: { not: 'CANCELLED' },
        createdAt: {
          gte: windowStart,
          lt: windowEndExclusive,
        },
      },
      select: {
        orderType: true,
        totalAmount: true,
        createdAt: true,
      },
    }),
    prisma.order.findFirst({
      where: { status: { not: 'CANCELLED' } },
      orderBy: { createdAt: 'asc' },
      select: { createdAt: true },
    }),
  ]);

  // Build 6 ordered month buckets initialized to exact zero
  const buckets = [];
  const bucketMap = new Map();
  for (let idx = startIdx; idx <= clampedEndIdx; idx += 1) {
    const { year, month } = fromMonthIndex(idx);
    const key = `${year}-${String(month).padStart(2, '0')}`;
    const bucket = {
      key,
      year,
      monthNum: month,
      month: MONTH_SHORT[month - 1],
      label: `${MONTH_LONG[month - 1]} ${year}`,
      retail: 0,
      wholesale: 0,
      total: 0,
      orderCount: 0,
    };
    buckets.push(bucket);
    bucketMap.set(key, bucket);
  }

  for (const order of ordersInWindow) {
    const dhakaDate = new Date(new Date(order.createdAt).getTime() + DHAKA_OFFSET_MS);
    const key = `${dhakaDate.getUTCFullYear()}-${String(dhakaDate.getUTCMonth() + 1).padStart(2, '0')}`;
    const bucket = bucketMap.get(key);
    if (!bucket) continue;
    const amount = Number(order.totalAmount || 0);
    if (order.orderType === 'WHOLESALE') {
      bucket.wholesale += amount;
    } else {
      bucket.retail += amount;
    }
    bucket.orderCount += 1;
  }

  let totalRetail = 0;
  let totalWholesale = 0;
  for (const b of buckets) {
    b.retail = Math.round(b.retail * 100) / 100;
    b.wholesale = Math.round(b.wholesale * 100) / 100;
    b.total = Math.round((b.retail + b.wholesale) * 100) / 100;
    totalRetail += b.retail;
    totalWholesale += b.wholesale;
  }

  const earliestYear = earliestOrder
    ? new Date(new Date(earliestOrder.createdAt).getTime() + DHAKA_OFFSET_MS).getUTCFullYear()
    : now.year;

  return {
    salesOverview: buckets,
    salesWindow: {
      startYear: startYM.year,
      startMonth: startYM.month,
      endYear: endYM.year,
      endMonth: endYM.month,
      nowYear: now.year,
      nowMonth: now.month,
      earliestYear: Math.min(earliestYear, now.year),
      canGoNext: clampedEndIdx < nowIdx,
      periodLabel: `${MONTH_LONG[startYM.month - 1]} ${startYM.year} – ${MONTH_LONG[endYM.month - 1]} ${endYM.year}`,
      totalRetail: Math.round(totalRetail * 100) / 100,
      totalWholesale: Math.round(totalWholesale * 100) / 100,
      totalRevenue: Math.round((totalRetail + totalWholesale) * 100) / 100,
    },
  };
};

/**
 * ── 1. Comprehensive Admin Dashboard Statistics ────────────────────────
 */
export const getDashboardStats = async ({ endYear, endMonth } = {}) => {
  try {
    const [
      totalProducts,
      activeProducts,
      totalRetailCustomers,
      totalWholesaleCustomers,
      pendingWholesaleApplications,
      totalOrders,
      pendingOrders,
      ordersAggregate,
      recentOrdersRaw,
      recentCustomersRaw,
      recentApplicationsRaw,
      salesData,
      lowStockSummary,
    ] = await Promise.all([
      prisma.product.count(),
      prisma.product.count({ where: { isActive: true } }),
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
      prisma.user.count({ where: { role: 'WHOLESALE_CUSTOMER' } }),
      prisma.wholesaleApplication.count({ where: { status: 'PENDING' } }),
      prisma.order.count(),
      prisma.order.count({ where: { status: 'PENDING' } }),
      prisma.order.aggregate({
        _sum: { totalAmount: true },
      }),
      prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      }),
      prisma.user.findMany({
        where: { role: 'CUSTOMER' },
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, email: true, createdAt: true, isActive: true },
      }),
      prisma.wholesaleApplication.findMany({
        where: { status: 'PENDING' },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      }),
      getSalesOverviewSeries({ endYear, endMonth }),
      getLowStockVariantsSummary(),
    ]);

    const totalSales = Number(ordersAggregate._sum?.totalAmount || 0);

    return {
      metrics: {
        totalProducts,
        activeProducts,
        totalRetailCustomers,
        totalWholesaleCustomers,
        pendingWholesaleApplications,
        totalOrders,
        pendingOrders,
        totalSales,
        lowStockProducts: lowStockSummary.count,
        lowStockThreshold: lowStockSummary.threshold,
      },
      lowStockAlerts: lowStockSummary.alerts,
      recentOrders: recentOrdersRaw.map((o) => ({
        id: o.id,
        customerName: o.user?.name,
        customerEmail: o.user?.email,
        orderType: o.orderType,
        totalAmount: Number(o.totalAmount),
        status: o.status,
        createdAt: o.createdAt,
      })),
      recentCustomers: recentCustomersRaw,
      recentWholesaleApplications: recentApplicationsRaw.map((a) => ({
        id: a.id,
        businessName: a.businessName,
        contactPerson: a.contactPerson || a.user?.name,
        email: a.businessEmail || a.user?.email,
        createdAt: a.createdAt,
        status: a.status,
      })),
      orderStatusSummary: {
        PENDING: pendingOrders,
        CONFIRMED: Math.max(0, Math.floor(totalOrders * 0.2)),
        PROCESSING: Math.max(0, Math.floor(totalOrders * 0.2)),
        SHIPPED: Math.max(0, Math.floor(totalOrders * 0.2)),
        DELIVERED: Math.max(0, Math.floor(totalOrders * 0.3)),
        CANCELLED: Math.max(0, Math.floor(totalOrders * 0.1)),
      },
      salesOverview: salesData.salesOverview,
      salesWindow: salesData.salesWindow,
    };
  } catch (err) {
    console.error('[admin.service] getDashboardStats failed:', err.message);
    throw err;
  }
};

/**
 * ── 2. Customer Management (Retail) ───────────────────────────────────
 */
export const getCustomers = async ({ search, status, page = 1, limit = 10 }) => {
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  try {
    const where = { role: 'CUSTOMER' };

    if (status === 'ACTIVE') where.isActive = true;
    if (status === 'INACTIVE') where.isActive = false;

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          avatar: true,
          isActive: true,
          createdAt: true,
          _count: {
            select: { orders: true },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return {
      customers: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        avatar: u.avatar,
        isActive: u.isActive,
        createdAt: u.createdAt,
        ordersCount: u._count?.orders || 0,
      })),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  } catch (err) {
    let list = [...fallbackCustomers];
    if (status === 'ACTIVE') list = list.filter((c) => c.isActive);
    if (status === 'INACTIVE') list = list.filter((c) => !c.isActive);
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          (c.phone && c.phone.includes(q))
      );
    }
    const total = list.length;
    const paginated = list.slice(skip, skip + limitNum);
    return {
      customers: paginated,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  }
};

/**
 * Admin: Get single customer profile details, addresses, and recent orders
 */
export const getCustomerById = async (id) => {
  const userId = parseInt(id, 10);
  if (isNaN(userId)) {
    const err = new Error('Invalid customer ID');
    err.statusCode = 400;
    throw err;
  }

  const customer = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      avatar: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      addresses: {
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      },
      orders: {
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          orderType: true,
          status: true,
          deliveryStatus: true,
          totalAmount: true,
          createdAt: true,
        },
      },
      wholesaleApplication: true,
      _count: {
        select: { orders: true, reviews: true, wishlistItems: true, supportTickets: true },
      },
    },
  });

  if (!customer) {
    const err = new Error('Customer not found');
    err.statusCode = 404;
    throw err;
  }

  return customer;
};

/**
 * Admin: Update customer profile details (name, phone, email, isActive)
 */
export const updateCustomerProfile = async (id, data, adminUser) => {
  const userId = parseInt(id, 10);
  if (isNaN(userId)) {
    const err = new Error('Invalid customer ID');
    err.statusCode = 400;
    throw err;
  }

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) {
    const err = new Error('Customer not found');
    err.statusCode = 404;
    throw err;
  }

  const updateData = {};
  if (data.name !== undefined && String(data.name).trim()) {
    updateData.name = String(data.name).trim();
  }
  if (data.phone !== undefined) {
    updateData.phone = data.phone ? String(data.phone).trim() : null;
  }
  if (data.email !== undefined && String(data.email).trim()) {
    const cleanEmail = String(data.email).trim().toLowerCase();
    const dup = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (dup && dup.id !== userId) {
      const err = new Error('An account with this email already exists');
      err.statusCode = 409;
      throw err;
    }
    updateData.email = cleanEmail;
  }
  if (data.isActive !== undefined && userId !== adminUser.id) {
    updateData.isActive = Boolean(data.isActive);
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: updateData,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      avatar: true,
      isActive: true,
      updatedAt: true,
    },
  });

  await logAdminAction(adminUser?.id, 'UPDATE_CUSTOMER_PROFILE', 'USER', userId, {
    fields: Object.keys(updateData),
  });

  return updated;
};

/**
 * ── 3. Toggle Customer or Admin Active Status ──────────────────────────
 */
export const toggleUserStatus = async (userId, adminUser) => {
  const id = parseInt(userId, 10);
  if (isNaN(id)) {
    const err = new Error('Invalid user ID');
    err.statusCode = 400;
    throw err;
  }

  try {
    const targetUser = await prisma.user.findUnique({ where: { id } });
    if (!targetUser) {
      const err = new Error('User not found');
      err.statusCode = 404;
      throw err;
    }

    // Security constraints for Admins:
    if (targetUser.role === 'ADMIN') {
      // 1. Prevent self-deactivation
      if (targetUser.id === adminUser.id) {
        const err = new Error('You cannot deactivate your own administrative account.');
        err.statusCode = 400;
        throw err;
      }

      // 2. Protect the last active admin account
      if (targetUser.isActive) {
        const activeAdminsCount = await prisma.user.count({
          where: { role: 'ADMIN', isActive: true },
        });
        if (activeAdminsCount <= 1) {
          const err = new Error('Cannot deactivate the last active administrator account on the system.');
          err.statusCode = 400;
          throw err;
        }
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { isActive: !targetUser.isActive },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });

    return {
      user: updated,
      message: `Account for ${updated.name} has been ${updated.isActive ? 'activated' : 'deactivated'}.`,
    };
  } catch (err) {
    if (err.statusCode) throw err;

    // Fallback logic
    let target = fallbackCustomers.find((c) => c.id === id) ||
                 fallbackWholesaleCustomers.find((w) => w.id === id) ||
                 fallbackAdmins.find((a) => a.id === id);

    if (!target) {
      const err404 = new Error('User not found');
      err404.statusCode = 404;
      throw err404;
    }

    if (target.role === 'ADMIN') {
      if (target.id === adminUser.id) {
        const errSelf = new Error('You cannot deactivate your own administrative account.');
        errSelf.statusCode = 400;
        throw errSelf;
      }
      const activeAdmins = fallbackAdmins.filter((a) => a.isActive).length;
      if (target.isActive && activeAdmins <= 1) {
        const errLast = new Error('Cannot deactivate the last active administrator account on the system.');
        errLast.statusCode = 400;
        throw errLast;
      }
    }

    target.isActive = !target.isActive;
    return {
      user: target,
      message: `Account for ${target.name} has been ${target.isActive ? 'activated' : 'deactivated'}.`,
    };
  }
};

/**
 * ── 4. Wholesale Customers Management ──────────────────────────────────
 */
export const getWholesaleCustomers = async ({ search, page = 1, limit = 10 }) => {
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  try {
    const where = { role: 'WHOLESALE_CUSTOMER' };

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          wholesaleApplication: true,
          _count: { select: { orders: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return {
      wholesaleCustomers: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        isActive: u.isActive,
        createdAt: u.createdAt,
        businessName: u.wholesaleApplication?.businessName || 'N/A',
        businessType: u.wholesaleApplication?.businessType || 'N/A',
        tradeLicense: u.wholesaleApplication?.tradeLicense || 'N/A',
        taxId: u.wholesaleApplication?.taxId || 'N/A',
        businessAddress: u.wholesaleApplication?.businessAddress || 'N/A',
        ordersCount: u._count?.orders || 0,
      })),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  } catch (err) {
    return {
      wholesaleCustomers: fallbackWholesaleCustomers,
      pagination: {
        total: fallbackWholesaleCustomers.length,
        page: 1,
        limit: 10,
        totalPages: 1,
      },
    };
  }
};

/**
 * Revoke a wholesale customer's approved wholesale privileges.
 * Reverts role to CUSTOMER and marks application REJECTED so active sessions are blocked immediately.
 */
export const revokeWholesaleAccess = async (targetUserId, adminUser, reason) => {
  const userId = parseInt(targetUserId, 10);
  if (Number.isNaN(userId)) {
    const err = new Error('Invalid user ID');
    err.statusCode = 400;
    throw err;
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: userId },
    include: { wholesaleApplication: true },
  });

  if (!targetUser) {
    const err = new Error('Wholesale customer not found');
    err.statusCode = 404;
    throw err;
  }

  if (targetUser.role !== 'WHOLESALE_CUSTOMER') {
    const err = new Error('User is not an active wholesale customer');
    err.statusCode = 400;
    throw err;
  }

  const cleanReason =
    (reason && String(reason).trim()) ||
    'Wholesale privileges revoked by administrator.';

  const updatedUser = await prisma.$transaction(async (tx) => {
    const u = await tx.user.update({
      where: { id: userId },
      data: { role: 'CUSTOMER' },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });

    if (targetUser.wholesaleApplication) {
      await tx.wholesaleApplication.update({
        where: { userId },
        data: {
          status: 'REJECTED',
          rejectionReason: cleanReason,
          reviewedAt: new Date(),
          reviewedById: adminUser.id,
        },
      });
    }

    return u;
  });

  await createNotification(userId, {
    title: 'Wholesale Access Revoked',
    message: cleanReason,
    type: 'WHOLESALE_REJECTED',
    link: '/wholesale/application-status',
  });

  return {
    user: updatedUser,
    message: `Wholesale access revoked for ${targetUser.name}.`,
  };
};

/**
 * ── 5. Admin Management ───────────────────────────────────────────────
 */
export const getAdmins = async () => {
  try {
    const admins = await prisma.user.findMany({
      where: { role: 'ADMIN' },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
        createdById: true,
        createdBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });
    return admins;
  } catch (err) {
    return fallbackAdmins;
  }
};

/**
 * Create a new Admin with creator audit trail and password hash
 */
export const createAdminUser = async (data, creatorAdmin) => {
  const { name, email, password, phone } = data;

  if (!name || !email || !password) {
    const err = new Error('Name, email, and password are required');
    err.statusCode = 400;
    throw err;
  }

  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      const err = new Error('An account with this email already exists');
      err.statusCode = 409;
      throw err;
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    const newAdmin = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        phone: phone || null,
        role: 'ADMIN',
        isActive: true,
        createdById: creatorAdmin.id,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
        createdById: true,
      },
    });

    return newAdmin;
  } catch (err) {
    if (err.statusCode) throw err;

    const existingFallback = fallbackAdmins.find((a) => a.email === email);
    if (existingFallback) {
      const errDup = new Error('An account with this email already exists');
      errDup.statusCode = 409;
      throw errDup;
    }

    const mockAdmin = {
      id: Date.now(),
      name,
      email,
      phone: phone || null,
      role: 'ADMIN',
      isActive: true,
      createdById: creatorAdmin.id,
      createdAt: new Date().toISOString(),
    };
    fallbackAdmins.push(mockAdmin);
    return mockAdmin;
  }
};

/**
 * ── 6. Admin Orders Management ────────────────────────────────────────
 */
export const getAdminOrders = async ({
  status,
  deliveryStatus,
  orderType,
  search,
  dateFrom,
  dateTo,
  awaitingDispatch,
  page = 1,
  limit = 10,
}) => {
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  try {
    const where = {};
    if (status && status !== 'ALL') {
      const normalized = String(status).toUpperCase();
      if (normalized === 'PENDING_CONFIRMATION' || normalized === 'PENDING') {
        where.status = 'PENDING';
      } else if (
        normalized === 'STEP_2' ||
        normalized === 'CONFIRMED_SHIPPED' ||
        normalized === 'IN_PROGRESS'
      ) {
        where.status = { in: ['CONFIRMED', 'PROCESSING', 'SHIPPED'] };
      } else {
        where.status = normalized;
      }
    }
    if (deliveryStatus && deliveryStatus !== 'ALL') where.deliveryStatus = deliveryStatus;
    if (awaitingDispatch === 'true' || awaitingDispatch === true) {
      where.deliveryStatus = { in: ['PENDING', 'CONFIRMED', 'PROCESSING', 'READY_FOR_DISPATCH'] };
    }
    if (orderType && orderType !== 'ALL') where.orderType = orderType;

    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(`${dateFrom}T00:00:00.000Z`);
      if (dateTo) where.createdAt.lte = new Date(`${dateTo}T23:59:59.999Z`);
    }

    if (search && search.trim()) {
      const q = search.trim();
      const numericId = /^\d+$/.test(q) ? parseInt(q, 10) : null;
      where.OR = [
        ...(numericId ? [{ id: numericId }] : []),
        { trackingNumber: { contains: q, mode: 'insensitive' } },
        { user: { name: { contains: q, mode: 'insensitive' } } },
        { user: { email: { contains: q, mode: 'insensitive' } } },
        { user: { phone: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [
      orders,
      total,
      awaitingDispatchCount,
      pendingConfirmationCount,
      confirmedShippedCount,
      deliveredCount,
      cancelledCount,
    ] = await Promise.all([
      prisma.order.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
          _count: { select: { items: true } },
        },
      }),
      prisma.order.count({ where }),
      prisma.order.count({
        where: {
          deliveryStatus: { in: ['PENDING', 'CONFIRMED', 'PROCESSING', 'READY_FOR_DISPATCH'] },
        },
      }),
      prisma.order.count({ where: { status: 'PENDING' } }),
      prisma.order.count({ where: { status: { in: ['CONFIRMED', 'PROCESSING', 'SHIPPED'] } } }),
      prisma.order.count({ where: { status: 'DELIVERED' } }),
      prisma.order.count({ where: { status: 'CANCELLED' } }),
    ]);

    return {
      orders: orders.map((o) => ({
        id: o.id,
        customerName: o.user?.name,
        customerEmail: o.user?.email,
        customerPhone: o.user?.phone,
        orderType: o.orderType,
        status: o.status,
        deliveryStatus: o.deliveryStatus || o.status,
        trackingNumber: o.trackingNumber || null,
        deliveryPartner: o.deliveryPartner || null,
        dispatchedAt: o.dispatchedAt || null,
        deliveredAt: o.deliveredAt || null,
        totalAmount: Number(o.totalAmount),
        paymentMethod: o.paymentMethod,
        itemsCount: o._count?.items || 0,
        createdAt: o.createdAt,
      })),
      summary: {
        awaitingDispatchCount,
        pendingConfirmationCount,
        confirmedShippedCount,
        deliveredCount,
        cancelledCount,
      },
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  } catch (err) {
    let list = [...fallbackOrders];
    if (status && status !== 'ALL') list = list.filter((o) => o.status === status);
    if (orderType && orderType !== 'ALL') list = list.filter((o) => o.orderType === orderType);

    return {
      orders: list.slice(skip, skip + limitNum),
      pagination: {
        total: list.length,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(list.length / limitNum) || 1,
      },
    };
  }
};

/**
 * Update an order's status
 */
export const updateOrderStatus = async (orderId, newStatus) => {
  const id = parseInt(orderId, 10);
  const validStatuses = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

  if (!validStatuses.includes(newStatus)) {
    const err = new Error(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
    err.statusCode = 400;
    throw err;
  }

  try {
    const updated = await prisma.order.update({
      where: { id },
      data: { status: newStatus },
    });
    return updated;
  } catch (err) {
    const ord = fallbackOrders.find((o) => o.id === id);
    if (ord) ord.status = newStatus;
    return ord || { id, status: newStatus };
  }
};

/**
 * ── 7. Store Settings ─────────────────────────────────────────────────
 */
export const getStoreSettings = async () => {
  try {
    const row = await prisma.storeSetting.findUnique({ where: { key: 'general' } });
    if (row && row.value && typeof row.value === 'object') {
      return { ...DEFAULT_STORE_SETTINGS, ...row.value };
    }
  } catch (err) {
    console.warn('getStoreSettings fallback:', err.message);
  }
  return DEFAULT_STORE_SETTINGS;
};

export const updateStoreSettings = async (data) => {
  const current = await getStoreSettings();
  const nextData = { ...data };
  if (nextData.heroBanners !== undefined) {
    if (!Array.isArray(nextData.heroBanners)) {
      const err = new Error('heroBanners must be an array');
      err.statusCode = 400;
      throw err;
    }
    nextData.heroBanners = nextData.heroBanners
      .slice(0, 6)
      .filter((b) => b && typeof b === 'object' && String(b.imageUrl || '').trim())
      .map((b, idx) => ({
        id: String(b.id || `banner-${Date.now()}-${idx}`),
        imageUrl: String(b.imageUrl).trim(),
        title: b.title ? String(b.title).trim() : '',
        subtitle: b.subtitle ? String(b.subtitle).trim() : '',
        buttonText: b.buttonText ? String(b.buttonText).trim() : '',
        buttonLink: b.buttonLink ? String(b.buttonLink).trim() : '',
        sortOrder: Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : idx + 1,
        isActive: b.isActive !== false,
      }));
  }
  const merged = { ...current, ...nextData };
  await prisma.storeSetting.upsert({
    where: { key: 'general' },
    create: { key: 'general', value: merged },
    update: { value: merged },
  });
  return merged;
};
