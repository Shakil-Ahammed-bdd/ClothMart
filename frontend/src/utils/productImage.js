import productImagePlaceholder from '../assets/product-image-placeholder.svg';

export const PRODUCT_IMAGE_PLACEHOLDER = productImagePlaceholder;

/**
 * Safely apply Cloudinary automatic format (WebP/AVIF), quality, and width resizing.
 * Leaves non-Cloudinary and already-transformed URLs completely untouched.
 */
export const optimizeImageUrl = (url = '', width = 600) => {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (!trimmed.includes('res.cloudinary.com/') || !trimmed.includes('/image/upload/')) {
    return trimmed;
  }
  // Avoid double-injecting transformations
  if (/\/image\/upload\/[^/]*(f_auto|q_auto|w_\d+)/.test(trimmed)) {
    return trimmed;
  }
  const safeWidth = Math.max(120, Math.min(1600, Math.round(Number(width) || 600)));
  return trimmed.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${safeWidth},c_limit/`);
};

export const getProductImageUrl = (images = [], { width = 0 } = {}) => {
  if (!Array.isArray(images)) return '';
  const primary = images.find((image) => image?.isPrimary && typeof image.url === 'string' && image.url.trim());
  const raw = primary
    ? primary.url.trim()
    : images.find((image) => typeof image?.url === 'string' && image.url.trim())?.url.trim() || '';
  if (!raw) return '';
  return width > 0 ? optimizeImageUrl(raw, width) : raw;
};

export const getProductDisplayImageUrl = (images = [], options = { width: 520 }) =>
  getProductImageUrl(images, options) || PRODUCT_IMAGE_PLACEHOLDER;
