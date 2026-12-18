import productImagePlaceholder from '../assets/product-image-placeholder.svg';

export const PRODUCT_IMAGE_PLACEHOLDER = productImagePlaceholder;

export const getProductImageUrl = (images = []) => {
  if (!Array.isArray(images)) return '';
  const primary = images.find((image) => image?.isPrimary && typeof image.url === 'string' && image.url.trim());
  if (primary) return primary.url.trim();
  const first = images.find((image) => typeof image?.url === 'string' && image.url.trim());
  return first?.url.trim() || '';
};

export const getProductDisplayImageUrl = (images = []) =>
  getProductImageUrl(images) || PRODUCT_IMAGE_PLACEHOLDER;
