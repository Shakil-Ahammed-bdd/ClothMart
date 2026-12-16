// backend/src/services/wholesale.service.js
// Business logic for wholesale account application, review, and status tracking.

import prisma from '../config/prismaClient.js';
import { createNotification, notifyAdmins } from './notification.service.js';
import {
  sendWholesaleApprovedEmail,
  sendWholesaleRejectedEmail,
} from './email/email.service.js';

// In-memory application tracking fallback for local development when DB is offline
const fallbackApplications = new Map();
let nextFallbackAppId = 100;

// Pre-seed some fallback applications for demo and testing if needed
const initFallbackData = () => {
  if (fallbackApplications.size === 0) {
    fallbackApplications.set(2, {
      id: 1,
      userId: 2,
      businessName: 'Chittagong Fashion Hub',
      contactPerson: 'Rahim Chowdhury',
      businessEmail: 'rahim@chittagongfashion.com',
      phone: '01811223344',
      businessAddress: '12 GEC Circle, Agrabad, Chittagong',
      businessType: 'Retailer',
      description: 'We run 3 retail outlets in Chittagong and require regular wholesale orders of shirts and panjabis.',
      tradeLicense: 'TRAD/CTG/2024/9841',
      taxId: 'TIN-482019482',
      website: 'https://chittagongfashion.com',
      status: 'PENDING',
      rejectionReason: null,
      reviewedAt: null,
      reviewedById: null,
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      updatedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      user: {
        id: 2,
        name: 'Regular Customer',
        email: 'customer@gmail.com',
        role: 'CUSTOMER',
      },
      reviewedBy: null,
    });
  }
};
initFallbackData();

/**
 * Get the current user's wholesale status
 */
export const getWholesaleStatus = async (userId, userRole) => {
  // If already WHOLESALE_CUSTOMER or ADMIN, status is APPROVED
  if (userRole === 'WHOLESALE_CUSTOMER' || userRole === 'ADMIN') {
    return {
      status: 'APPROVED',
      role: userRole,
      canAccessWholesale: true,
      message: 'Your wholesale account is active and approved.',
    };
  }

  try {
    const application = await prisma.wholesaleApplication.findUnique({
      where: { userId },
    });

    if (!application) {
      return {
        status: 'NOT_APPLIED',
        role: userRole,
        canAccessWholesale: false,
        message: 'You have not submitted a wholesale account application yet.',
      };
    }

    return {
      status: application.status,
      role: userRole,
      canAccessWholesale: application.status === 'APPROVED',
      application: {
        id: application.id,
        businessName: application.businessName,
        contactPerson: application.contactPerson,
        businessEmail: application.businessEmail,
        phone: application.phone,
        businessType: application.businessType,
        businessAddress: application.businessAddress,
        tradeLicense: application.tradeLicense,
        taxId: application.taxId,
        website: application.website,
        description: application.description,
        status: application.status,
        rejectionReason: application.rejectionReason,
        createdAt: application.createdAt,
        reviewedAt: application.reviewedAt,
      },
      message:
        application.status === 'PENDING'
          ? 'Your wholesale application has been submitted and is currently under review by our admin team.'
          : application.status === 'REJECTED'
          ? `Your wholesale application was not approved. Reason: ${application.rejectionReason || 'Business information incomplete'}`
          : 'Your wholesale account is active and approved.',
    };
  } catch (dbErr) {
    const application = fallbackApplications.get(userId);
    if (!application) {
      return {
        status: 'NOT_APPLIED',
        role: userRole,
        canAccessWholesale: false,
        message: 'You have not submitted a wholesale account application yet.',
      };
    }

    return {
      status: application.status,
      role: userRole,
      canAccessWholesale: application.status === 'APPROVED',
      application,
      message:
        application.status === 'PENDING'
          ? 'Your wholesale application has been submitted and is currently under review by our admin team.'
          : application.status === 'REJECTED'
          ? `Your wholesale application was not approved. Reason: ${application.rejectionReason || 'Business information incomplete'}`
          : 'Your wholesale account is active and approved.',
    };
  }
};

/**
 * Get detailed application data for the current authenticated user
 */
export const getMyApplication = async (userId) => {
  try {
    const application = await prisma.wholesaleApplication.findUnique({
      where: { userId },
      include: {
        reviewedBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    if (!application) {
      const err = new Error('No wholesale application found for this account');
      err.statusCode = 404;
      throw err;
    }

    return application;
  } catch (dbErr) {
    if (dbErr.statusCode === 404) throw dbErr;

    const application = fallbackApplications.get(userId);
    if (!application) {
      const err = new Error('No wholesale application found for this account');
      err.statusCode = 404;
      throw err;
    }
    return application;
  }
};

/**
 * Submit or resubmit a wholesale application
 */
export const submitWholesaleApplication = async (userId, userRole, data) => {
  const {
    businessName,
    contactPerson,
    businessEmail,
    phone,
    businessAddress,
    businessType,
    description,
    tradeLicense,
    taxId,
    website,
  } = data;

  // Role validation: only CUSTOMER can apply
  if (userRole === 'WHOLESALE_CUSTOMER' || userRole === 'ADMIN') {
    const err = new Error('You already have wholesale or administrative privileges');
    err.statusCode = 400;
    throw err;
  }

  // Required field validation
  if (!businessName || !contactPerson || !businessEmail || !phone || !businessAddress || !businessType || !description) {
    const err = new Error('Business name, contact person, email, phone, address, type, and description are required');
    err.statusCode = 400;
    throw err;
  }

  try {
    const existing = await prisma.wholesaleApplication.findUnique({
      where: { userId },
    });

    if (existing) {
      if (existing.status === 'PENDING') {
        const err = new Error('You already have a pending wholesale application under review');
        err.statusCode = 400;
        throw err;
      }
      if (existing.status === 'APPROVED') {
        const err = new Error('Your wholesale account has already been approved');
        err.statusCode = 400;
        throw err;
      }
    }

    const application = await prisma.wholesaleApplication.upsert({
      where: { userId },
      update: {
        businessName,
        contactPerson,
        businessEmail,
        phone,
        businessAddress,
        businessType,
        description,
        tradeLicense: tradeLicense || null,
        taxId: taxId || null,
        website: website || null,
        status: 'PENDING',
        rejectionReason: null,
        reviewedAt: null,
        reviewedById: null,
      },
      create: {
        userId,
        businessName,
        contactPerson,
        businessEmail,
        phone,
        businessAddress,
        businessType,
        description,
        tradeLicense: tradeLicense || null,
        taxId: taxId || null,
        website: website || null,
        status: 'PENDING',
      },
    });

    // In-app notification for user
    await createNotification(userId, {
      title: 'Wholesale Application Submitted',
      message: `Your wholesale account application for "${businessName}" has been received and is currently under review by our admin team.`,
      type: 'INFO',
      link: '/wholesale/application-status',
    });

    // Notify active Admins of new wholesale application pending review
    await notifyAdmins({
      title: 'New Wholesale Application Pending Review',
      message: `${businessName} (${contactPerson}) submitted a wholesale account application.`,
      type: 'INFO',
      link: '/admin/wholesale-applications',
    });

    return application;
  } catch (dbErr) {
    if (dbErr.statusCode) throw dbErr;

    // Check fallback
    const existing = fallbackApplications.get(userId);
    if (existing) {
      if (existing.status === 'PENDING') {
        const err = new Error('You already have a pending wholesale application under review');
        err.statusCode = 400;
        throw err;
      }
      if (existing.status === 'APPROVED') {
        const err = new Error('Your wholesale account has already been approved');
        err.statusCode = 400;
        throw err;
      }
    }

    const appId = existing ? existing.id : nextFallbackAppId++;
    const appData = {
      id: appId,
      userId,
      businessName,
      contactPerson,
      businessEmail,
      phone,
      businessAddress,
      businessType,
      description,
      tradeLicense: tradeLicense || null,
      taxId: taxId || null,
      website: website || null,
      status: 'PENDING',
      rejectionReason: null,
      reviewedAt: null,
      reviewedById: null,
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      user: {
        id: userId,
        name: contactPerson || 'Customer',
        email: businessEmail,
        role: userRole,
      },
      reviewedBy: null,
    };
    fallbackApplications.set(userId, appData);

    await createNotification(userId, {
      title: 'Wholesale Application Submitted',
      message: `Your wholesale account application for "${businessName}" has been received and is currently under review by our admin team.`,
      type: 'INFO',
      link: '/wholesale/application-status',
    });

    return appData;
  }
};

/**
 * Admin: List all wholesale applications with optional status filter and search query
 */
export const getAllApplications = async ({ status, search, page = 1, limit = 10 }) => {
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  try {
    const where = {};

    if (status && status !== 'ALL') {
      where.status = status;
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { businessName: { contains: q, mode: 'insensitive' } },
        { businessEmail: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
        { contactPerson: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [applications, total] = await Promise.all([
      prisma.wholesaleApplication.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: { id: true, name: true, email: true, role: true },
          },
          reviewedBy: {
            select: { id: true, name: true, email: true },
          },
        },
      }),
      prisma.wholesaleApplication.count({ where }),
    ]);

    return {
      applications,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  } catch (dbErr) {
    // In-memory fallback
    let apps = Array.from(fallbackApplications.values());

    if (status && status !== 'ALL') {
      apps = apps.filter((a) => a.status === status);
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      apps = apps.filter(
        (a) =>
          (a.businessName && a.businessName.toLowerCase().includes(q)) ||
          (a.businessEmail && a.businessEmail.toLowerCase().includes(q)) ||
          (a.phone && a.phone.includes(q)) ||
          (a.contactPerson && a.contactPerson.toLowerCase().includes(q))
      );
    }

    apps.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const total = apps.length;
    const paginated = apps.slice(skip, skip + limitNum);

    return {
      applications: paginated,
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
 * Admin: Get single wholesale application details by ID
 */
export const getApplicationById = async (applicationId) => {
  const id = parseInt(applicationId, 10);
  if (isNaN(id)) {
    const err = new Error('Invalid application ID');
    err.statusCode = 400;
    throw err;
  }

  try {
    const application = await prisma.wholesaleApplication.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, name: true, email: true, phone: true, role: true, createdAt: true },
        },
        reviewedBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    if (!application) {
      const err = new Error('Wholesale application not found');
      err.statusCode = 404;
      throw err;
    }

    return application;
  } catch (dbErr) {
    if (dbErr.statusCode === 404) throw dbErr;

    const app = Array.from(fallbackApplications.values()).find((a) => a.id === id);
    if (!app) {
      const err = new Error('Wholesale application not found');
      err.statusCode = 404;
      throw err;
    }
    return app;
  }
};

/**
 * Admin: Approve a wholesale application
 */
export const approveApplication = async (applicationId, adminUser) => {
  const id = parseInt(applicationId, 10);
  if (isNaN(id)) {
    const err = new Error('Invalid application ID');
    err.statusCode = 400;
    throw err;
  }

  try {
    const application = await prisma.wholesaleApplication.findUnique({
      where: { id },
    });

    if (!application) {
      const err = new Error('Wholesale application not found');
      err.statusCode = 404;
      throw err;
    }

    // Security check: Admins cannot approve their own application
    if (application.userId === adminUser.id) {
      const err = new Error('Admins cannot review or approve their own wholesale application');
      err.statusCode = 400;
      throw err;
    }

    // Prevent re-approval
    if (application.status === 'APPROVED') {
      const err = new Error('This wholesale application has already been approved');
      err.statusCode = 400;
      throw err;
    }

    const now = new Date();

    // Transaction: update application status + promote user role
    const [updatedApp, updatedUser] = await prisma.$transaction([
      prisma.wholesaleApplication.update({
        where: { id },
        data: {
          status: 'APPROVED',
          rejectionReason: null,
          reviewedAt: now,
          reviewedById: adminUser.id,
        },
      }),
      prisma.user.update({
        where: { id: application.userId },
        data: {
          role: 'WHOLESALE_CUSTOMER',
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
        },
      }),
    ]);

    // Send in-app notification to the approved user
    await createNotification(application.userId, {
      title: 'Wholesale Application Approved! 🎉',
      message: `Congratulations! Your wholesale account for "${application.businessName}" has been approved by admin ${adminUser.name}. You now have full access to our wholesale catalog, tiered discounts, and bulk purchasing.`,
      type: 'SUCCESS',
      link: '/shop/wholesale',
    });

    // Non-blocking approval email to applicant's registered email address
    sendWholesaleApprovedEmail({
      name: updatedUser.name,
      email: updatedUser.email,
      businessName: updatedApp.businessName,
    }).catch((emailErr) => {
      console.warn(
        `[Wholesale] Approval email delivery failed for application #${updatedApp.id}: ${emailErr.message}`
      );
    });

    return {
      application: updatedApp,
      user: updatedUser,
      message: `Application for "${application.businessName}" approved successfully. User role upgraded to WHOLESALE_CUSTOMER.`,
    };
  } catch (dbErr) {
    if (dbErr.statusCode) throw dbErr;

    // Fallback handling
    const app = Array.from(fallbackApplications.values()).find((a) => a.id === id);
    if (!app) {
      const err = new Error('Wholesale application not found');
      err.statusCode = 404;
      throw err;
    }

    if (app.userId === adminUser.id) {
      const err = new Error('Admins cannot review or approve their own wholesale application');
      err.statusCode = 400;
      throw err;
    }

    if (app.status === 'APPROVED') {
      const err = new Error('This wholesale application has already been approved');
      err.statusCode = 400;
      throw err;
    }

    app.status = 'APPROVED';
    app.rejectionReason = null;
    app.reviewedAt = new Date().toISOString();
    app.reviewedById = adminUser.id;
    app.reviewedBy = { id: adminUser.id, name: adminUser.name, email: adminUser.email };
    if (app.user) app.user.role = 'WHOLESALE_CUSTOMER';

    await createNotification(app.userId, {
      title: 'Wholesale Application Approved! 🎉',
      message: `Congratulations! Your wholesale account for "${app.businessName}" has been approved by admin ${adminUser.name}. You now have full access to our wholesale catalog, tiered discounts, and bulk purchasing.`,
      type: 'SUCCESS',
      link: '/shop/wholesale',
    });

    return {
      application: app,
      user: { id: app.userId, role: 'WHOLESALE_CUSTOMER' },
      message: `Application for "${app.businessName}" approved successfully. User role upgraded to WHOLESALE_CUSTOMER.`,
    };
  }
};

/**
 * Admin: Reject a wholesale application with explanation
 */
export const rejectApplication = async (applicationId, adminUser, reason) => {
  const id = parseInt(applicationId, 10);
  if (isNaN(id)) {
    const err = new Error('Invalid application ID');
    err.statusCode = 400;
    throw err;
  }

  if (!reason || reason.trim().length < 5) {
    const err = new Error('A detailed rejection reason (minimum 5 characters) is required');
    err.statusCode = 400;
    throw err;
  }

  try {
    const application = await prisma.wholesaleApplication.findUnique({
      where: { id },
    });

    if (!application) {
      const err = new Error('Wholesale application not found');
      err.statusCode = 404;
      throw err;
    }

    if (application.userId === adminUser.id) {
      const err = new Error('Admins cannot review or reject their own wholesale application');
      err.statusCode = 400;
      throw err;
    }

    if (application.status === 'APPROVED') {
      const err = new Error('Cannot reject an already approved application without explicit revocation');
      err.statusCode = 400;
      throw err;
    }

    // Prevent duplicate rejection & duplicate rejection emails
    if (application.status === 'REJECTED') {
      const err = new Error('This wholesale application has already been rejected');
      err.statusCode = 400;
      throw err;
    }

    const now = new Date();

    const updatedApp = await prisma.wholesaleApplication.update({
      where: { id },
      data: {
        status: 'REJECTED',
        rejectionReason: reason.trim(),
        reviewedAt: now,
        reviewedById: adminUser.id,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    });

    // Notify user of rejection with reason
    await createNotification(application.userId, {
      title: 'Wholesale Application Update',
      message: `Your wholesale application for "${application.businessName}" was not approved. Reason: ${reason.trim()}. You may update and resubmit your application.`,
      type: 'WARNING',
      link: '/wholesale/application-status',
    });

    // Non-blocking rejection email to applicant's registered email address (does not modify Retail role)
    if (updatedApp.user?.email) {
      sendWholesaleRejectedEmail({
        name: updatedApp.user.name,
        email: updatedApp.user.email,
        businessName: updatedApp.businessName,
        reason: updatedApp.rejectionReason,
      }).catch((emailErr) => {
        console.warn(
          `[Wholesale] Rejection email delivery failed for application #${updatedApp.id}: ${emailErr.message}`
        );
      });
    }

    return {
      application: updatedApp,
      message: `Application for "${application.businessName}" has been rejected.`,
    };
  } catch (dbErr) {
    if (dbErr.statusCode) throw dbErr;

    const app = Array.from(fallbackApplications.values()).find((a) => a.id === id);
    if (!app) {
      const err = new Error('Wholesale application not found');
      err.statusCode = 404;
      throw err;
    }

    if (app.userId === adminUser.id) {
      const err = new Error('Admins cannot review or reject their own wholesale application');
      err.statusCode = 400;
      throw err;
    }

    if (app.status === 'APPROVED') {
      const err = new Error('Cannot reject an already approved application without explicit revocation');
      err.statusCode = 400;
      throw err;
    }

    app.status = 'REJECTED';
    app.rejectionReason = reason.trim();
    app.reviewedAt = new Date().toISOString();
    app.reviewedById = adminUser.id;
    app.reviewedBy = { id: adminUser.id, name: adminUser.name, email: adminUser.email };

    await createNotification(app.userId, {
      title: 'Wholesale Application Update',
      message: `Your wholesale application for "${app.businessName}" was not approved. Reason: ${reason.trim()}. You may update and resubmit your application.`,
      type: 'WARNING',
      link: '/wholesale/application-status',
    });

    return {
      application: app,
      message: `Application for "${app.businessName}" has been rejected.`,
    };
  }
};
