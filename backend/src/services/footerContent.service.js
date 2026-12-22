// backend/src/services/footerContent.service.js
// PostgreSQL-backed Footer Links ("Policies & Support") & Website Page Content CMS service.

import prisma from '../config/prismaClient.js';

export const DEFAULT_FOOTER_LINKS = [
  { title: 'Track Order', url: '/track-order', sortOrder: 1 },
  { title: 'About Us', url: '/about', sortOrder: 2 },
  { title: 'FAQ', url: '/faq', sortOrder: 3 },
  { title: 'Shipping Policy', url: '/shipping-policy', sortOrder: 4 },
  { title: 'Return Policy', url: '/return-policy', sortOrder: 5 },
  { title: 'Exchange Policy', url: '/exchange-policy', sortOrder: 6 },
  { title: 'Refund Policy', url: '/refund-policy', sortOrder: 7 },
  { title: 'Contact Support', url: '/contact', sortOrder: 8 },
  { title: 'Admin Portal', url: '/admin/dashboard', sortOrder: 9 },
];

export const MANAGED_PAGE_SLUGS = [
  { slug: 'about', defaultTitle: 'About Us' },
  { slug: 'faq', defaultTitle: 'FAQ' },
  { slug: 'shipping-policy', defaultTitle: 'Shipping Policy' },
  { slug: 'return-policy', defaultTitle: 'Return Policy' },
  { slug: 'exchange-policy', defaultTitle: 'Exchange Policy' },
  { slug: 'refund-policy', defaultTitle: 'Refund Policy' },
  { slug: 'contact', defaultTitle: 'Contact Support' },
];

const normalizeUrl = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  return raw.startsWith('/') ? raw : `/${raw}`;
};

const parseBool = (value, fallback) => {
  if (value === undefined) return fallback;
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return fallback;
};

/** Strip unsafe scripts, iframes, and inline event handlers from rich-text HTML. */
export const sanitizeRichHtml = (html = '') => {
  let clean = String(html || '');
  clean = clean.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  clean = clean.replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '');
  clean = clean.replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '');
  clean = clean.replace(/<embed\b[^>]*>/gi, '');
  clean = clean.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  clean = clean.replace(/(href|src)\s*=\s*(['"])\s*javascript:[^'"]*\2/gi, '$1=$2#$2');
  return clean.trim();
};

// ── Public Read-Only Queries ─────────────────────────────────────────
export const getPublicFooterLinks = async (storefront = 'RETAIL') => {
  const isWholesale = String(storefront).toUpperCase() === 'WHOLESALE';
  return prisma.footerLink.findMany({
    where: {
      isEnabled: true,
      ...(isWholesale ? { showOnWholesale: true } : { showOnRetail: true }),
    },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      title: true,
      url: true,
      showOnRetail: true,
      showOnWholesale: true,
      sortOrder: true,
    },
  });
};

export const getPublicPageContent = async (slug) => {
  const cleanSlug = String(slug || '').trim().toLowerCase();
  if (!cleanSlug) return null;
  const page = await prisma.websitePageContent.findUnique({ where: { slug: cleanSlug } });
  if (!page || !page.isPublished) return null;
  return page;
};

// ── Admin Footer Links CRUD ──────────────────────────────────────────
export const listFooterLinks = async () => {
  return prisma.footerLink.findMany({
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
};

export const createFooterLink = async (payload) => {
  const title = String(payload.title || '').trim();
  const url = normalizeUrl(payload.url);
  if (!title || !url) {
    const err = new Error('Both link title and URL/route are required.');
    err.statusCode = 400;
    throw err;
  }

  const dup = await prisma.footerLink.findUnique({ where: { url } });
  if (dup) {
    const err = new Error(`A footer link with route "${url}" already exists.`);
    err.statusCode = 409;
    throw err;
  }

  const count = await prisma.footerLink.count();
  return prisma.footerLink.create({
    data: {
      title,
      url,
      isEnabled: parseBool(payload.isEnabled, true),
      showOnRetail: parseBool(payload.showOnRetail, true),
      showOnWholesale: parseBool(payload.showOnWholesale, true),
      sortOrder: payload.sortOrder !== undefined ? parseInt(payload.sortOrder, 10) || count + 1 : count + 1,
      isSystem: false,
    },
  });
};

export const updateFooterLink = async (id, payload) => {
  const linkId = parseInt(id, 10);
  const existing = await prisma.footerLink.findUnique({ where: { id: linkId } });
  if (!existing) {
    const err = new Error('Footer link not found.');
    err.statusCode = 404;
    throw err;
  }

  const data = {};
  if (payload.title !== undefined) {
    const t = String(payload.title).trim();
    if (!t) {
      const err = new Error('Link title cannot be empty.');
      err.statusCode = 400;
      throw err;
    }
    data.title = t;
  }
  if (payload.url !== undefined) {
    const u = normalizeUrl(payload.url);
    if (!u) {
      const err = new Error('Link URL/route cannot be empty.');
      err.statusCode = 400;
      throw err;
    }
    if (u !== existing.url) {
      const dup = await prisma.footerLink.findUnique({ where: { url: u } });
      if (dup) {
        const err = new Error(`A footer link with route "${u}" already exists.`);
        err.statusCode = 409;
        throw err;
      }
    }
    data.url = u;
  }
  if (payload.isEnabled !== undefined) data.isEnabled = parseBool(payload.isEnabled, existing.isEnabled);
  if (payload.showOnRetail !== undefined) data.showOnRetail = parseBool(payload.showOnRetail, existing.showOnRetail);
  if (payload.showOnWholesale !== undefined) data.showOnWholesale = parseBool(payload.showOnWholesale, existing.showOnWholesale);
  if (payload.sortOrder !== undefined) data.sortOrder = parseInt(payload.sortOrder, 10) || existing.sortOrder;

  return prisma.footerLink.update({ where: { id: linkId }, data });
};

export const deleteFooterLink = async (id) => {
  const linkId = parseInt(id, 10);
  const existing = await prisma.footerLink.findUnique({ where: { id: linkId } });
  if (!existing) {
    const err = new Error('Footer link not found.');
    err.statusCode = 404;
    throw err;
  }
  await prisma.footerLink.delete({ where: { id: linkId } });
  return { deleted: true, id: linkId };
};

export const reorderFooterLinks = async (orderedIds = []) => {
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    const err = new Error('orderedIds array is required.');
    err.statusCode = 400;
    throw err;
  }
  await prisma.$transaction(
    orderedIds.map((id, idx) =>
      prisma.footerLink.update({
        where: { id: parseInt(id, 10) },
        data: { sortOrder: idx + 1 },
      })
    )
  );
  return listFooterLinks();
};

export const restoreDefaultFooterLinks = async () => {
  for (const def of DEFAULT_FOOTER_LINKS) {
    await prisma.footerLink.upsert({
      where: { url: def.url },
      create: {
        title: def.title,
        url: def.url,
        sortOrder: def.sortOrder,
        isEnabled: true,
        showOnRetail: true,
        showOnWholesale: true,
        isSystem: true,
      },
      update: {},
    });
  }
  return listFooterLinks();
};

// ── Admin Website Page Contents CMS ──────────────────────────────────
export const listPageContents = async () => {
  const rows = await prisma.websitePageContent.findMany();
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  return MANAGED_PAGE_SLUGS.map(({ slug, defaultTitle }) => {
    const existing = bySlug.get(slug);
    return (
      existing || {
        id: null,
        slug,
        title: defaultTitle,
        subtitle: '',
        contentHtml: '',
        isPublished: true,
        showOnRetail: true,
        showOnWholesale: true,
        updatedAt: null,
      }
    );
  });
};

export const upsertPageContent = async (slug, payload) => {
  const cleanSlug = String(slug || '').trim().toLowerCase();
  const meta = MANAGED_PAGE_SLUGS.find((m) => m.slug === cleanSlug);
  if (!meta) {
    const err = new Error(`Unsupported page slug: "${cleanSlug}".`);
    err.statusCode = 400;
    throw err;
  }
  const title = String(payload.title || meta.defaultTitle).trim() || meta.defaultTitle;
  const subtitle = payload.subtitle !== undefined ? String(payload.subtitle).trim() : null;
  const contentHtml = sanitizeRichHtml(payload.contentHtml || '');
  const isPublished = parseBool(payload.isPublished, true);
  const showOnRetail = parseBool(payload.showOnRetail, true);
  const showOnWholesale = parseBool(payload.showOnWholesale, true);

  return prisma.websitePageContent.upsert({
    where: { slug: cleanSlug },
    create: { slug: cleanSlug, title, subtitle, contentHtml, isPublished, showOnRetail, showOnWholesale },
    update: { title, subtitle, contentHtml, isPublished, showOnRetail, showOnWholesale },
  });
};
