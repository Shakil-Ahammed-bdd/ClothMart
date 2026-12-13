// backend/tests/verify-admin-account.js
import assert from 'node:assert';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../src/config/prismaClient.js';
import * as authService from '../src/services/auth.service.js';
import * as adminService from '../src/services/admin.service.js';

console.log('\n--- Step 4: Independent Admin Account Verification ---\n');

// 1. Check Admin in PostgreSQL database
console.log('1. Checking Admin account in PostgreSQL (clothmart_db)...');
const adminInDb = await prisma.user.findUnique({
  where: { email: 'admin@gmail.com' },
});

assert.ok(adminInDb, 'Admin record must exist in PostgreSQL database');
console.log('   ✓ Found admin in database:', adminInDb.email, `(ID: ${adminInDb.id})`);

// 2. Verify role ADMIN and isActive true
console.log('2. Verifying role and active status...');
assert.strictEqual(adminInDb.role, 'ADMIN', 'Admin role must be ADMIN');
assert.strictEqual(adminInDb.isActive, true, 'Admin isActive must be true');
console.log('   ✓ Role is ADMIN and isActive is true');

// 3. Test bcrypt password comparison
console.log('3. Testing bcrypt password comparison with Admin123...');
const passwordMatches = await bcrypt.compare('Admin123', adminInDb.password);
assert.strictEqual(passwordMatches, true, 'Admin123 must match database bcrypt hash');
console.log('   ✓ bcrypt.compare("Admin123", hash) returned TRUE');

// Test wrong password rejected
const wrongMatches = await bcrypt.compare('WrongPassword', adminInDb.password);
assert.strictEqual(wrongMatches, false, 'Wrong password must be rejected');
console.log('   ✓ Wrong password comparison returned FALSE');

// 4. Test Admin login service and JWT authorization
console.log('4. Testing authService.loginUser and JWT token generation...');
const loginResult = await authService.loginUser({
  email: 'admin@gmail.com',
  password: 'Admin123',
});

assert.ok(loginResult.user, 'Login must return user');
assert.ok(loginResult.token, 'Login must return JWT token');
assert.strictEqual(loginResult.user.role, 'ADMIN');
assert.strictEqual(loginResult.user.email, 'admin@gmail.com');
assert.strictEqual(loginResult.user.password, undefined, 'Password must not be in response');

const decoded = jwt.verify(loginResult.token, process.env.JWT_SECRET);
assert.strictEqual(decoded.role, 'ADMIN', 'Decoded token role must be ADMIN');
assert.strictEqual(decoded.email, 'admin@gmail.com');
console.log('   ✓ Login succeeded, JWT token signed with ADMIN role');

// 5. Ensure the Admin can access admin dashboard statistics
console.log('5. Ensuring Admin can access dashboard metrics...');
const dashboardStats = await adminService.getDashboardStats();
assert.ok(dashboardStats.metrics, 'Dashboard metrics must be accessible');
assert.ok(typeof dashboardStats.metrics.totalProducts === 'number');
assert.ok(typeof dashboardStats.metrics.totalOrders === 'number');
console.log('   ✓ Admin dashboard statistics successfully retrieved:');
console.log('     Total Products:', dashboardStats.metrics.totalProducts);
console.log('     Total Orders:', dashboardStats.metrics.totalOrders);
console.log('     Active Products:', dashboardStats.metrics.activeProducts);

console.log('\n========================================');
console.log('Step 4: All Admin Account Verifications PASSED!');
console.log('========================================\n');

await prisma.$disconnect();
process.exit(0);
