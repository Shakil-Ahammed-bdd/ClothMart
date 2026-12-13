// backend/tests/admin-init.test.js
// Verification suite for the Initial ClothMart Admin account.

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import * as authService from '../src/services/auth.service.js';
import { adminOnly } from '../src/middlewares/adminMiddleware.js';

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

async function runAdminTests() {
  console.log('\n--- Running ClothMart Initial Admin Account Verification ---\n');

  // Test 1: Password Hash Security
  console.log('Test Suite 1: Password Hashing & Security');
  const plainPassword = 'Admin123';
  const sampleHash = '$2a$12$fbba/j6eJBvr4jmdMK8R7Ok/V.U/RY6WNkCFsxK0d8QBCjIl6Tnb6';
  
  const isMatch = await bcrypt.compare(plainPassword, sampleHash);
  assert(isMatch === true, 'bcrypt correctly verifies plain password "Admin123" against the salt rounds 12 hash');
  
  const wrongMatch = await bcrypt.compare('WrongPassword', sampleHash);
  assert(wrongMatch === false, 'bcrypt rejects incorrect password');

  // Test 2: Admin Login Verification
  console.log('\nTest Suite 2: Admin Login Verification');
  const loginRes = await authService.loginUser({
    email: 'admin@gmail.com',
    password: 'Admin123',
  });

  assert(loginRes.user.email === 'admin@gmail.com', 'Admin user email is admin@gmail.com');
  assert(loginRes.user.role === 'ADMIN', 'Admin user role is ADMIN');
  assert(loginRes.user.isActive === true, 'Admin account status is ACTIVE (isActive: true)');
  assert(!('password' in loginRes.user), 'CRITICAL: Password hash is NEVER exposed in login response');
  assert(typeof loginRes.token === 'string' && loginRes.token.length > 20, 'Valid signed JWT token returned');

  // Test 3: JWT Verification
  console.log('\nTest Suite 3: Admin JWT Claims');
  const decoded = jwt.verify(loginRes.token, process.env.JWT_SECRET);
  assert(decoded.email === 'admin@gmail.com', 'JWT payload email claim matches');
  assert(decoded.role === 'ADMIN', 'JWT payload role claim is ADMIN');

  // Test 4: Protected Admin Dashboard Access Verification
  console.log('\nTest Suite 4: Protected Admin Dashboard Access');
  let nextCalled = false;
  const mockReq = { user: loginRes.user };
  const mockRes = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; },
  };

  adminOnly(mockReq, mockRes, () => { nextCalled = true; });
  assert(nextCalled === true, 'Admin successfully passes adminOnly middleware to access Admin Dashboard');

  // Test 5: Rejection of Invalid Password
  console.log('\nTest Suite 5: Reject Invalid Admin Credentials');
  let rejected = false;
  try {
    await authService.loginUser({
      email: 'admin@gmail.com',
      password: 'WrongPassword999',
    });
  } catch (err) {
    rejected = true;
    assert(err.statusCode === 401, 'Login fails with 401 for incorrect password');
    assert(err.message === 'Invalid email or password', 'Anti-enumeration generic error returned');
  }
  assert(rejected === true, 'Failed login attempt was blocked');

  console.log(`\n---------------------------------------------------`);
  console.log(`Results: ${passed} Passed, ${failed} Failed`);
  console.log(`---------------------------------------------------\n`);

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runAdminTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
