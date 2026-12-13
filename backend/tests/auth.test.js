// backend/tests/auth.test.js
// Automated verification for Auth and RBAC middleware.

import jwt from 'jsonwebtoken';
import { adminOnly, wholesaleOrAdmin, customerOrAdmin } from '../src/middlewares/adminMiddleware.js';

// Setup test environment
process.env.JWT_SECRET = 'test_jwt_secret_key_1234567890';
process.env.JWT_EXPIRES_IN = '1h';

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

// Mock Express response helper
function createMockRes() {
  const res = {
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
  return res;
}

console.log('\n--- Running ClothMart Admin Auth & Authorization Tests ---\n');

// Test 1: JWT token signing & decoding
console.log('Test Suite 1: JWT Generation & Verification');
const adminPayload = { id: 1, email: 'admin@clothmart.com', role: 'ADMIN' };
const customerPayload = { id: 2, email: 'customer@clothmart.com', role: 'CUSTOMER' };
const wholesalePayload = { id: 3, email: 'wholesale@clothmart.com', role: 'WHOLESALE_CUSTOMER' };

const adminToken = jwt.sign(adminPayload, process.env.JWT_SECRET);
const customerToken = jwt.sign(customerPayload, process.env.JWT_SECRET);

const decodedAdmin = jwt.verify(adminToken, process.env.JWT_SECRET);
assert(decodedAdmin.role === 'ADMIN', 'Decoded admin token preserves ADMIN role');

const decodedCustomer = jwt.verify(customerToken, process.env.JWT_SECRET);
assert(decodedCustomer.role === 'CUSTOMER', 'Decoded customer token preserves CUSTOMER role');

// Test 2: adminOnly middleware blocks non-admins
console.log('\nTest Suite 2: adminOnly RBAC Middleware');

// 2a: Customer attempting admin access
const reqCustomer = { user: customerPayload };
const resCustomer = createMockRes();
let nextCalled = false;
adminOnly(reqCustomer, resCustomer, () => { nextCalled = true; });

assert(resCustomer.statusCode === 403, 'Customer blocked with 403 Forbidden on adminOnly');
assert(resCustomer.body?.success === false, 'Error response body formatted with success: false');
assert(!nextCalled, 'next() is NOT called when role is CUSTOMER');

// 2b: Wholesale customer attempting admin access
const reqWholesale = { user: wholesalePayload };
const resWholesale = createMockRes();
nextCalled = false;
adminOnly(reqWholesale, resWholesale, () => { nextCalled = true; });

assert(resWholesale.statusCode === 403, 'Wholesale customer blocked with 403 Forbidden on adminOnly');
assert(!nextCalled, 'next() is NOT called when role is WHOLESALE_CUSTOMER');

// 2c: Admin accessing adminOnly
const reqAdmin = { user: adminPayload };
const resAdmin = createMockRes();
nextCalled = false;
adminOnly(reqAdmin, resAdmin, () => { nextCalled = true; });

assert(nextCalled === true, 'next() IS called when role is ADMIN');
assert(resAdmin.statusCode === 200, 'Status remains 200 for valid admin');

// Test 3: wholesaleOrAdmin RBAC Middleware
console.log('\nTest Suite 3: wholesaleOrAdmin RBAC Middleware');

const resWholesaleCheck = createMockRes();
nextCalled = false;
wholesaleOrAdmin(reqWholesale, resWholesaleCheck, () => { nextCalled = true; });
assert(nextCalled === true, 'next() IS called for WHOLESALE_CUSTOMER on wholesaleOrAdmin');

const resCustomerWholesaleCheck = createMockRes();
nextCalled = false;
wholesaleOrAdmin(reqCustomer, resCustomerWholesaleCheck, () => { nextCalled = true; });
assert(resCustomerWholesaleCheck.statusCode === 403, 'Customer blocked with 403 on wholesaleOrAdmin');
assert(!nextCalled, 'next() is NOT called for CUSTOMER on wholesaleOrAdmin');

console.log(`\n---------------------------------------------------`);
console.log(`Results: ${passed} Passed, ${failed} Failed`);
console.log(`---------------------------------------------------\n`);

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
