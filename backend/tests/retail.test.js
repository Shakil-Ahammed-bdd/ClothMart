// backend/tests/retail.test.js
// Automated verification for Retail Products, Categories, and Security Projections.

import * as productService from '../src/services/product.service.js';
import * as categoryService from '../src/services/category.service.js';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

async function runTests() {
  console.log('\n--- Running ClothMart Retail Products & Categories Tests ---\n');

  // Test 1: Category Listing
  console.log('Test Suite 1: Category Listing');
  const categories = await categoryService.getAllCategories();
  assert(Array.isArray(categories), 'Categories returned as an array');
  assert(categories.length > 0, `Returned ${categories.length} categories`);
  assert(categories[0].name && categories[0].slug, 'Category items have name and slug');

  // Test 2: Retail Product Listing & Strict Security Projection
  console.log('\nTest Suite 2: Retail Product Listing & Security Projection');
  const result = await productService.getRetailProducts({ page: 1, limit: 10 });
  assert(Array.isArray(result.products), 'Products returned as an array in result.products');
  assert(result.products.length > 0, `Returned ${result.products.length} products`);
  assert(result.pagination?.total > 0, 'Pagination metadata included with total count');

  // CRITICAL SECURITY ASSERTION: No wholesalePrice in retail query response
  let wholesalePriceLeaked = false;
  for (const prod of result.products) {
    if ('wholesalePrice' in prod && prod.wholesalePrice !== undefined) {
      wholesalePriceLeaked = true;
      break;
    }
  }
  assert(!wholesalePriceLeaked, 'CRITICAL SECURITY: wholesalePrice is NOT exposed in retail products list');

  // Check product structure
  const firstProd = result.products[0];
  assert(typeof firstProd.retailPrice === 'number', 'retailPrice is formatted as a numeric value');
  assert(Array.isArray(firstProd.variants), 'Product includes variants array');
  assert(Array.isArray(firstProd.availableSizes), 'Product includes computed availableSizes');
  assert(Array.isArray(firstProd.availableColors), 'Product includes computed availableColors');
  assert(typeof firstProd.totalStock === 'number', 'Product includes computed totalStock');

  // Test 3: Search Filter
  console.log('\nTest Suite 3: Search Filtering');
  const searchResult = await productService.getRetailProducts({ search: 'Oxford' });
  assert(searchResult.products.length > 0, 'Search for "Oxford" returned matching products');
  const allMatchSearch = searchResult.products.every(
    (p) => p.name.toLowerCase().includes('oxford') || p.description.toLowerCase().includes('oxford')
  );
  assert(allMatchSearch, 'All returned products match the search query');

  // Test 4: Category Filter
  console.log('\nTest Suite 4: Category Filtering');
  const targetCatId = categories[0]?.id || 1;
  const catFilterResult = await productService.getRetailProducts({ categoryId: targetCatId });
  assert(catFilterResult.products.length > 0, `Category filter returned products for categoryId ${targetCatId}`);
  const allMatchCat = catFilterResult.products.every((p) => p.categoryId === targetCatId);
  assert(allMatchCat, `All returned products belong to categoryId ${targetCatId}`);

  // Test 5: Price Range Filter
  console.log('\nTest Suite 5: Price Range Filtering');
  const priceResult = await productService.getRetailProducts({ minPrice: 1500, maxPrice: 2000 });
  assert(priceResult.products.length > 0, 'Price range filter 1500-2000 returned products');
  const allInPriceRange = priceResult.products.every(
    (p) => p.retailPrice >= 1500 && p.retailPrice <= 2000
  );
  assert(allInPriceRange, 'All returned products are within the 1500-2000 price range');

  // Test 6: Single Product Details Lookup & Security Projection
  console.log('\nTest Suite 6: Single Product Details Lookup');
  const singleSlug = 'premium-oxford-cotton-casual-shirt';
  const singleProd = await productService.getRetailProductBySlug(singleSlug);
  assert(singleProd.slug === singleSlug, `Product fetched by slug: ${singleProd.name}`);
  assert(!('wholesalePrice' in singleProd) || singleProd.wholesalePrice === undefined, 'CRITICAL: Single product lookup does NOT leak wholesalePrice');
  assert(singleProd.variants.length > 0, 'Single product has detailed variants');

  console.log(`\n---------------------------------------------------`);
  console.log(`Results: ${passed} Passed, ${failed} Failed`);
  console.log(`---------------------------------------------------\n`);

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
