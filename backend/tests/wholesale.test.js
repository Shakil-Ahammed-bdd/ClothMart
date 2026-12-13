// backend/tests/wholesale.test.js
// Automated verification for Wholesale Access Control, Protected Pricing,
// MOQ Validation, Stock Validation, and Cart Separation.

import jwt from 'jsonwebtoken';
import * as productService from '../src/services/product.service.js';
import * as wholesaleService from '../src/services/wholesale.service.js';
import { protect } from '../src/middlewares/authMiddleware.js';
import { wholesaleOrAdmin } from '../src/middlewares/adminMiddleware.js';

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

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
}

async function runWholesaleTests() {
  console.log('\n--- Running ClothMart Wholesale Access & MOQ Validation Tests ---\n');

  const customerToken = jwt.sign(
    { id: 2, email: 'customer@gmail.com', role: 'CUSTOMER' },
    process.env.JWT_SECRET
  );
  const wholesaleToken = jwt.sign(
    { id: 3, email: 'trader@gmail.com', role: 'WHOLESALE_CUSTOMER' },
    process.env.JWT_SECRET
  );
  const adminToken = jwt.sign(
    { id: 1, email: 'admin@gmail.com', role: 'ADMIN' },
    process.env.JWT_SECRET
  );

  // Test 1: Guest Access Blocked
  console.log('Test Suite 1: Guest (Unauthenticated) Access Blocked');
  const guestReq = { headers: {} };
  const guestRes = createMockRes();
  let guestNext = false;
  await protect(guestReq, guestRes, () => { guestNext = true; });
  assert(guestRes.statusCode === 401, 'Guest request without JWT returns 401 Unauthorized');
  assert(!guestNext, 'Downstream handlers not called for unauthenticated guest');

  // Test 2: Regular Customer Access Blocked
  console.log('\nTest Suite 2: Regular Customer Access Blocked');
  const custReq = { user: { id: 2, role: 'CUSTOMER', email: 'customer@gmail.com' } };
  const custRes = createMockRes();
  let custNext = false;
  wholesaleOrAdmin(custReq, custRes, () => { custNext = true; });
  assert(custRes.statusCode === 403, 'Regular CUSTOMER role blocked with 403 Forbidden from wholesale endpoints');
  assert(!custNext, 'Downstream wholesale controller not called for regular customer');

  // Test 3: Approved Wholesale Customer Access Granted
  console.log('\nTest Suite 3: Approved Wholesale Customer Access Granted');
  const wsReq = { user: { id: 3, role: 'WHOLESALE_CUSTOMER', email: 'trader@gmail.com' } };
  const wsRes = createMockRes();
  let wsNext = false;
  wholesaleOrAdmin(wsReq, wsRes, () => { wsNext = true; });
  assert(wsNext === true, 'Approved WHOLESALE_CUSTOMER passes wholesaleOrAdmin authorization');
  assert(wsRes.statusCode === 200, 'Status remains 200 for approved wholesale customer');

  // Test 4: Admin Access to Wholesale Granted
  console.log('\nTest Suite 4: Admin Access to Wholesale Granted');
  const admReq = { user: { id: 1, role: 'ADMIN', email: 'admin@gmail.com' } };
  const admRes = createMockRes();
  let admNext = false;
  wholesaleOrAdmin(admReq, admRes, () => { admNext = true; });
  assert(admNext === true, 'ADMIN passes wholesaleOrAdmin authorization');

  // Test 5: Wholesale Products Contain wholesalePrice and moq
  console.log('\nTest Suite 5: Wholesale Catalogue & Pricing Structure');
  const wholesaleList = await productService.getWholesaleProducts({ page: 1, limit: 10 });
  assert(Array.isArray(wholesaleList.products), 'Wholesale products returned as array');
  assert(wholesaleList.products.length > 0, `Returned ${wholesaleList.products.length} wholesale lots`);

  const firstWholesale = wholesaleList.products[0];
  assert(typeof firstWholesale.wholesalePrice === 'number', 'wholesalePrice is exposed on protected wholesale endpoint');
  assert(typeof firstWholesale.moq === 'number' && firstWholesale.moq >= 1, `Product includes configured MOQ: ${firstWholesale.moq} units`);
  assert(firstWholesale.wholesalePrice < firstWholesale.retailPrice, 'Wholesale unit price reflects significant bulk discount compared to retail');

  // Test 6: Retail API Still Does NOT Leak wholesalePrice
  console.log('\nTest Suite 6: Verify Retail API Security (Zero Leakage)');
  const retailList = await productService.getRetailProducts({ page: 1, limit: 10 });
  let wholesaleLeakedInRetail = false;
  for (const p of retailList.products) {
    if ('wholesalePrice' in p && p.wholesalePrice !== undefined) {
      wholesaleLeakedInRetail = true;
      break;
    }
  }
  assert(!wholesaleLeakedInRetail, 'CRITICAL: Retail API strictly continues to OMIT wholesalePrice');

  // Test 7: Backend MOQ Validation (Fails if quantity < MOQ)
  console.log('\nTest Suite 7: Server-side MOQ Validation');
  const inStockProduct = wholesaleList.products.find(
    (p) => p.moq > 1 && p.variants?.some((v) => v.stock >= p.moq)
  ) || firstWholesale;
  const testVariant = inStockProduct.variants.find((v) => v.stock >= inStockProduct.moq) || inStockProduct.variants[0];
  const requiredMoq = inStockProduct.moq;

  // Attempt to add below MOQ (e.g. MOQ - 1)
  const invalidCartMoq = await productService.validateWholesaleCart([
    { variantId: testVariant.id, quantity: Math.max(1, requiredMoq - 1) },
  ]);
  assert(invalidCartMoq.isValid === false, 'validateWholesaleCart flags invalid quantity when below product MOQ');
  assert(invalidCartMoq.errors.length > 0, 'Validation returns detailed MOQ violation error');
  assert(invalidCartMoq.errors[0].message.includes('MOQ') || invalidCartMoq.errors[0].message.includes('minimum order quantity'), 'Error message clearly references MOQ violation');

  // Test 8: Valid MOQ and Server Price Calculation
  console.log('\nTest Suite 8: Valid MOQ & Server-side Price Calculation');
  const validCart = await productService.validateWholesaleCart([
    { variantId: testVariant.id, quantity: requiredMoq },
  ]);
  assert(validCart.isValid === true, 'validateWholesaleCart succeeds when quantity meets MOQ');
  assert(validCart.subtotal === requiredMoq * inStockProduct.wholesalePrice, 'Server independently calculates subtotal (client prices cannot be forged)');

  // Test 9: Stock Validation (Fails if quantity > stock)
  console.log('\nTest Suite 9: Server-side Stock Bounds Check');
  const excessiveCart = await productService.validateWholesaleCart([
    { variantId: testVariant.id, quantity: testVariant.stock + 500 },
  ]);
  assert(excessiveCart.isValid === false, 'validateWholesaleCart flags error when requested quantity exceeds available variant stock');

  // Test 10: Wholesale Status Management for Customers
  console.log('\nTest Suite 10: Customer Wholesale Status & Application');
  const statusCust = await wholesaleService.getWholesaleStatus(2, 'CUSTOMER');
  assert(statusCust.canAccessWholesale === false, 'Regular customer status correctly returns canAccessWholesale: false');

  const statusApproved = await wholesaleService.getWholesaleStatus(3, 'WHOLESALE_CUSTOMER');
  assert(statusApproved.canAccessWholesale === true, 'Wholesale customer status correctly returns canAccessWholesale: true');

  console.log(`\n---------------------------------------------------`);
  console.log(`Results: ${passed} Passed, ${failed} Failed`);
  console.log(`---------------------------------------------------\n`);

  if (failed > 0) process.exit(1);
  else process.exit(0);
}

runWholesaleTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
