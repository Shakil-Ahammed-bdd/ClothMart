const STOREFRONT_VISIBILITY_FIELDS = {
  RETAIL: 'showOnRetail',
  WHOLESALE: 'showOnWholesale',
};

export const getCategoryVisibilityWhere = (storefront) => {
  const visibilityField = STOREFRONT_VISIBILITY_FIELDS[String(storefront).toUpperCase()];
  if (!visibilityField) {
    throw new TypeError(`Unknown category storefront: ${storefront}`);
  }

  return { isActive: true, [visibilityField]: true };
};

export const parseCategoryVisibility = (value, fieldName, defaultValue) => {
  if (value === undefined) return defaultValue;
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;

  const error = new Error(`${fieldName} must be a boolean value.`);
  error.statusCode = 400;
  throw error;
};

export const assertAtLeastOneStorefront = (
  showOnRetail,
  showOnWholesale,
  entityLabel = 'item'
) => {
  if (!showOnRetail && !showOnWholesale) {
    const error = new Error(
      `Please select at least one storefront visibility option (Retail or Wholesale) for this ${entityLabel}.`
    );
    error.statusCode = 400;
    throw error;
  }
};

export const getProductVisibilityWhere = (storefront) => {
  const visibilityField = STOREFRONT_VISIBILITY_FIELDS[String(storefront).toUpperCase()];
  if (!visibilityField) {
    throw new TypeError(`Unknown product storefront: ${storefront}`);
  }

  return {
    isActive: true,
    [visibilityField]: true,
    category: {
      isActive: true,
      [visibilityField]: true,
    },
  };
};

const formatCategoryDisplayName = (name = '') => {
  const trimmed = String(name || '').trim();
  if (!trimmed) return trimmed;
  if (trimmed === trimmed.toLowerCase()) {
    return trimmed.replace(/\b([a-z])/g, (char) => char.toUpperCase());
  }
  return trimmed;
};

export const toWholesaleCategory = (category) => ({
  id: category.id,
  name: formatCategoryDisplayName(category.name),
  slug: category.slug,
  imageUrl: category.imageUrl || null,
  showInNav: category.showInNav !== false,
  sortOrder: category.sortOrder ?? 0,
  showOnRetail: category.showOnRetail,
  showOnWholesale: category.showOnWholesale,
  productCount: category._count?.products || 0,
});
