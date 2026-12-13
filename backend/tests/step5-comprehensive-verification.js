// backend/tests/step5-comprehensive-verification.js
// Tests the 7 required verification steps directly against the live PostgreSQL database and Express app.

import assert from 'node:assert';
import app from '../src/app.js';
import prisma from '../src/config/prismaClient.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

console.log('\n--- Step 5: Comprehensive Registration & Admin Verification ---\n');

let server;
let baseUrl;

await new Promise((resolve) => {
  server = app.listen(0, '127.0.0.1', () => {
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}/api`;
    resolve();
  });
});

const timestamp = Date.now();
const customerEmail = `nasir_${timestamp}@gmail.com`;
const customerPassword = 'SecurePassword123';

try {
  // 1. New Customer Registration
  console.log('1. Testing new customer registration...');
  const regRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Nasir Hossain',
      email: customerEmail,
      password: customerPassword,
      phone: '01799887766',
    }),
  });

  const regData = await regRes.json();
  assert.strictEqual(regRes.status, 201, `Expected 201 Created, got ${regRes.status}`);
  assert.strictEqual(regData.success, true);
  assert.strictEqual(regData.data.user.role, 'CUSTOMER', 'New registration must have CUSTOMER role');
  assert.strictEqual(regData.data.user.email, customerEmail.toLowerCase());
  assert.strictEqual(regData.data.user.password, undefined, 'Password must not be in response');
  assert.ok(regData.data.token, 'Token must be issued');

  // Verify in PostgreSQL database
  const userInDb = await prisma.user.findUnique({ where: { email: customerEmail } });
  assert.ok(userInDb, 'User must exist in PostgreSQL users table');
  assert.strictEqual(userInDb.role, 'CUSTOMER');
  assert.strictEqual(userInDb.isActive, true);
  assert.ok(userInDb.password.startsWith('$2a$') || userInDb.password.startsWith('$2b$'), 'Password must be bcrypt hashed');
  console.log('   ✓ Customer registered in PostgreSQL (ID:', userInDb.id, ')');

  // 2. Duplicate Email Registration
  console.log('\n2. Testing duplicate email registration rejection...');
  const dupRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Duplicate Nasir',
      email: customerEmail,
      password: customerPassword,
    }),
  });

  const dupData = await dupRes.json();
  assert.strictEqual(dupRes.status, 409, `Expected 409 Conflict, got ${dupRes.status}`);
  assert.strictEqual(dupData.success, false);
  assert.ok(dupData.message.includes('already exists'));
  console.log('   ✓ Duplicate email rejected with 409 Conflict:', dupData.message);

  // 3. Invalid Email Format
  console.log('\n3. Testing invalid email rejection...');
  const invalidEmailRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Invalid Email User',
      email: 'not-an-email-address',
      password: customerPassword,
    }),
  });

  const invalidEmailData = await invalidEmailRes.json();
  assert.strictEqual(invalidEmailRes.status, 422, `Expected 422, got ${invalidEmailRes.status}`);
  assert.strictEqual(invalidEmailData.success, false);
  const emailErr = invalidEmailData.errors.find((e) => e.path === 'email');
  assert.ok(emailErr, 'Email error must be present');
  console.log('   ✓ Invalid email rejected with 422:', emailErr.msg);

  // 4. Weak Password Validation
  console.log('\n4. Testing weak password rejection...');
  const weakPassRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Weak Pass User',
      email: `weak_${timestamp}@gmail.com`,
      password: 'weak', // <8 chars, no uppercase, no numbers
    }),
  });

  const weakPassData = await weakPassRes.json();
  assert.strictEqual(weakPassRes.status, 422, `Expected 422, got ${weakPassRes.status}`);
  assert.strictEqual(weakPassData.success, false);
  const passErr = weakPassData.errors.find((e) => e.path === 'password');
  assert.ok(passErr, 'Password error must be present');
  console.log('   ✓ Weak password rejected with 422:', passErr.msg);

  // 5. Successful Login After Registration
  console.log('\n5. Testing customer login with newly registered credentials...');
  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: customerEmail,
      password: customerPassword,
    }),
  });

  const loginData = await loginRes.json();
  assert.strictEqual(loginRes.status, 200, `Expected 200 OK, got ${loginRes.status}`);
  assert.strictEqual(loginData.success, true);
  assert.strictEqual(loginData.data.user.email, customerEmail.toLowerCase());
  assert.strictEqual(loginData.data.user.role, 'CUSTOMER');
  assert.ok(loginData.data.token);
  console.log('   ✓ Registered customer logged in successfully, JWT received');

  // 6. Existing Admin Login
  console.log('\n6. Testing existing Admin login (admin@gmail.com / Admin123)...');
  const adminLoginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'admin@gmail.com',
      password: 'Admin123',
    }),
  });

  const adminLoginData = await adminLoginRes.json();
  assert.strictEqual(adminLoginRes.status, 200, `Expected 200 OK, got ${adminLoginRes.status}`);
  assert.strictEqual(adminLoginData.success, true);
  assert.strictEqual(adminLoginData.data.user.email, 'admin@gmail.com');
  assert.strictEqual(adminLoginData.data.user.role, 'ADMIN');
  const adminToken = adminLoginData.data.token;
  assert.ok(adminToken);
  console.log('   ✓ Admin logged in successfully with ADMIN role');

  // 7. Admin Dashboard Authorization Check
  console.log('\n7. Testing Admin Dashboard Authorization (/api/admin/dashboard-stats)...');
  
  // 7a: Customer token blocked from /admin/dashboard-stats with 403 Forbidden
  const customerAdminCheckRes = await fetch(`${baseUrl}/admin/dashboard-stats`, {
    headers: { Authorization: `Bearer ${loginData.data.token}` },
  });
  assert.strictEqual(customerAdminCheckRes.status, 403, 'Customer must be blocked with 403 from admin dashboard');
  console.log('   ✓ Customer blocked from Admin Dashboard with 403 Forbidden');

  // 7b: Admin token allowed
  const adminStatsRes = await fetch(`${baseUrl}/admin/dashboard-stats`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const adminStatsData = await adminStatsRes.json();
  assert.strictEqual(adminStatsRes.status, 200, 'Admin must be authorized with 200 OK');
  assert.strictEqual(adminStatsData.success, true);
  assert.ok(adminStatsData.data.metrics, 'Dashboard metrics returned');
  console.log('   ✓ Admin successfully authorized with 200 OK on /admin/dashboard-stats');

  console.log('\n======================================================');
  console.log('🎉 ALL 7 STEP 5 VERIFICATION CHECKS PASSED ON POSTGRESQL!');
  console.log('======================================================\n');
} finally {
  await new Promise((resolve) => server.close(resolve));
  await prisma.$disconnect();
}
