// backend/src/routes/storefront.routes.js
import { Router } from 'express';
import { getStoreSettings } from '../services/admin.service.js';
import { getPublicBanners } from '../services/banner.service.js';
import { subscribeNewsletter } from '../services/returnSupport.service.js';
import { getPublicFooterLinks, getPublicPageContent } from '../services/footerContent.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

const PUBLIC_CACHE_HEADER = 'public, max-age=60, stale-while-revalidate=120';

router.get('/config', async (_req, res, next) => {
  try {
    const [settings, retailBanners] = await Promise.all([
      getStoreSettings(),
      getPublicBanners('RETAIL'),
    ]);
    res.setHeader('Cache-Control', PUBLIC_CACHE_HEADER);
    return sendSuccess(res, {
      storeName: settings.storeName,
      supportEmail: settings.supportEmail,
      supportPhone: settings.supportPhone,
      officeAddress: settings.officeAddress,
      announcementEnabled: settings.announcementEnabled,
      announcementText: settings.announcementText,
      heroBadge: settings.heroBadge,
      heroTitle: settings.heroTitle,
      heroSubtitle: settings.heroSubtitle,
      heroBanners: retailBanners,
      deliveryChargeInsideDhaka: settings.deliveryChargeInsideDhaka,
      deliveryChargeOutsideDhaka: settings.deliveryChargeOutsideDhaka,
      freeShippingThreshold: settings.freeShippingThreshold,
      wholesaleDeliveryFee: settings.wholesaleDeliveryFee,
      returnWindowDays: settings.returnWindowDays,
    }, 'Storefront config retrieved');
  } catch (err) {
    next(err);
  }
});

router.get('/banners', async (_req, res, next) => {
  try {
    const banners = await getPublicBanners('RETAIL');
    res.setHeader('Cache-Control', PUBLIC_CACHE_HEADER);
    return sendSuccess(res, banners, 'Retail banners retrieved');
  } catch (err) {
    next(err);
  }
});

router.get('/footer-links', async (req, res, next) => {
  try {
    const links = await getPublicFooterLinks(req.query.storefront || 'RETAIL');
    res.setHeader('Cache-Control', PUBLIC_CACHE_HEADER);
    return sendSuccess(res, links, 'Footer links retrieved');
  } catch (err) {
    next(err);
  }
});

router.get('/pages/:slug', async (req, res, next) => {
  try {
    const page = await getPublicPageContent(req.params.slug);
    res.setHeader('Cache-Control', PUBLIC_CACHE_HEADER);
    return sendSuccess(res, page, page ? 'Page content retrieved' : 'No custom content');
  } catch (err) {
    next(err);
  }
});

router.post('/newsletter/subscribe', async (req, res, next) => {
  try {
    const result = await subscribeNewsletter(req.body?.email);
    return sendSuccess(res, result, result.message, result.alreadySubscribed ? 200 : 201);
  } catch (err) {
    next(err);
  }
});

export default router;
