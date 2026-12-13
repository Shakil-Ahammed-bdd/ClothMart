// backend/src/services/banner.service.js
// Portal-scoped Banner Management service (RETAIL & WHOLESALE).

import fs from 'node:fs';
import path from 'node:path';
import prisma from '../config/prismaClient.js';
import { BANNERS_UPLOAD_DIR } from '../middlewares/uploadMiddleware.js';

async function cleanupLocalBannerFile(imageUrl, excludeBannerId = null) {
  const url = String(imageUrl || '').trim();
  if (!url.startsWith('/api/uploads/banners/')) return;
  const filename = path.basename(url);
  if (!filename) return;
  const stillReferenced = await prisma.banner.count({
    where: {
      imageUrl: url,
      ...(excludeBannerId ? { id: { not: excludeBannerId } } : {}),
    },
  });
  if (stillReferenced > 0) return;
  const filePath = path.join(BANNERS_UPLOAD_DIR, filename);
  await fs.promises.unlink(filePath).catch(() => {});
}

function normalizePortal(portal) {
  const p = String(portal || '').trim().toUpperCase();
  if (p !== 'RETAIL' && p !== 'WHOLESALE') {
    const err = new Error('Banner portal must be RETAIL or WHOLESALE.');
    err.statusCode = 400;
    throw err;
  }
  return p;
}

export const getPublicBanners = async (portal = 'RETAIL') => {
  const validPortal = normalizePortal(portal);
  return prisma.banner.findMany({
    where: { portal: validPortal, isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
};

export const adminListBanners = async (portal) => {
  const where = portal ? { portal: normalizePortal(portal) } : {};
  return prisma.banner.findMany({
    where,
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
};

export const adminCreateBanner = async (data, adminUser) => {
  const portal = normalizePortal(data.portal || 'RETAIL');
  const imageUrl = String(data.imageUrl || '').trim();
  if (!imageUrl) {
    const err = new Error('Banner image is required.');
    err.statusCode = 400;
    throw err;
  }

  let sortOrder = parseInt(data.sortOrder, 10);
  if (isNaN(sortOrder) || sortOrder < 1) {
    const maxRow = await prisma.banner.aggregate({
      where: { portal },
      _max: { sortOrder: true },
    });
    sortOrder = (maxRow._max?.sortOrder || 0) + 1;
  }

  const created = await prisma.banner.create({
    data: {
      portal,
      imageUrl,
      title: data.title ? String(data.title).trim() : null,
      subtitle: data.subtitle ? String(data.subtitle).trim() : null,
      buttonText: data.buttonText ? String(data.buttonText).trim() : null,
      buttonLink: data.buttonLink ? String(data.buttonLink).trim() : null,
      sortOrder,
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
    },
  });

  if (adminUser?.id) {
    await prisma.auditLog.create({
      data: {
        adminId: adminUser.id,
        action: 'CREATE_BANNER',
        entityType: 'BANNER',
        entityId: String(created.id),
        details: { portal, title: created.title },
      },
    }).catch(() => {});
  }

  return created;
};

export const adminUpdateBanner = async (id, data, adminUser) => {
  const bannerId = parseInt(id, 10);
  if (isNaN(bannerId)) {
    const err = new Error('Invalid banner ID.');
    err.statusCode = 400;
    throw err;
  }

  const existing = await prisma.banner.findUnique({ where: { id: bannerId } });
  if (!existing) {
    const err = new Error('Banner not found.');
    err.statusCode = 404;
    throw err;
  }

  const updateData = {};
  if (data.imageUrl !== undefined) {
    const img = String(data.imageUrl || '').trim();
    if (!img) {
      const err = new Error('Banner image cannot be empty.');
      err.statusCode = 400;
      throw err;
    }
    updateData.imageUrl = img;
  }
  if (data.title !== undefined) updateData.title = data.title ? String(data.title).trim() : null;
  if (data.subtitle !== undefined) updateData.subtitle = data.subtitle ? String(data.subtitle).trim() : null;
  if (data.buttonText !== undefined) updateData.buttonText = data.buttonText ? String(data.buttonText).trim() : null;
  if (data.buttonLink !== undefined) updateData.buttonLink = data.buttonLink ? String(data.buttonLink).trim() : null;
  if (data.sortOrder !== undefined && !isNaN(parseInt(data.sortOrder, 10))) {
    updateData.sortOrder = parseInt(data.sortOrder, 10);
  }
  if (data.isActive !== undefined) updateData.isActive = Boolean(data.isActive);

  const updated = await prisma.banner.update({
    where: { id: bannerId },
    data: updateData,
  });

  if (updateData.imageUrl && existing.imageUrl && updateData.imageUrl !== existing.imageUrl) {
    await cleanupLocalBannerFile(existing.imageUrl, bannerId);
  }

  if (adminUser?.id) {
    await prisma.auditLog.create({
      data: {
        adminId: adminUser.id,
        action: 'UPDATE_BANNER',
        entityType: 'BANNER',
        entityId: String(updated.id),
        details: { portal: updated.portal, fields: Object.keys(updateData) },
      },
    }).catch(() => {});
  }

  return updated;
};

export const adminReorderBanners = async (portal, orderedIds = [], adminUser) => {
  const validPortal = normalizePortal(portal);
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    const err = new Error('orderedIds array is required.');
    err.statusCode = 400;
    throw err;
  }

  await prisma.$transaction(
    orderedIds.map((rawId, idx) =>
      prisma.banner.updateMany({
        where: { id: Number(rawId), portal: validPortal },
        data: { sortOrder: idx + 1 },
      })
    )
  );

  if (adminUser?.id) {
    await prisma.auditLog.create({
      data: {
        adminId: adminUser.id,
        action: 'REORDER_BANNERS',
        entityType: 'BANNER',
        entityId: validPortal,
        details: { orderedIds },
      },
    }).catch(() => {});
  }

  return adminListBanners(validPortal);
};

export const adminDeleteBanner = async (id, adminUser) => {
  const bannerId = parseInt(id, 10);
  if (isNaN(bannerId)) {
    const err = new Error('Invalid banner ID.');
    err.statusCode = 400;
    throw err;
  }

  const existing = await prisma.banner.findUnique({ where: { id: bannerId } });
  if (!existing) {
    const err = new Error('Banner not found.');
    err.statusCode = 404;
    throw err;
  }

  await prisma.banner.delete({ where: { id: bannerId } });
  await cleanupLocalBannerFile(existing.imageUrl);

  if (adminUser?.id) {
    await prisma.auditLog.create({
      data: {
        adminId: adminUser.id,
        action: 'DELETE_BANNER',
        entityType: 'BANNER',
        entityId: String(bannerId),
        details: { portal: existing.portal, title: existing.title },
      },
    }).catch(() => {});
  }

  return { deleted: true, id: bannerId };
};
