// clothmart/backend/tests/verify-registration-fix-permanent.js
import assert from 'node:assert';
import bcrypt from 'bcryptjs';
import prisma from '../src/config/prismaClient.js';
import * as authService from '../src/services/auth.service.js';

console.log('\n--- Running Permanent Registration Fix Verification ---');

async function main() {
  const testEmail = `permanent_test_${Date.now()}@gmail.com`;
  const rawPassword = 'Password123';
  const testName = 'Permanent Test Customer';
  const testPhone = '01712345678';

  // ── Test 1: Register a new customer successfully in PostgreSQL ──────
  console.log('\n1. Testing customer registration...');
  const regResult = await authService.registerUser({
    name: testName,
    email: testEmail,
    password: rawPassword,
    phone: testPhone,
  });

  assert.ok(regResult.user, 'User object must be returned');
  assert.ok(regResult.token, 'JWT token must be returned');
  assert.strictEqual(regResult.user.email, testEmail);
  assert.strictEqual(regResult.user.role, 'CUSTOMER');
  assert.strictEqual(regResult.user.isActive, true);
  assert.strictEqual(regResult.user.password, undefined, 'Password must not leak');
  console.log('   ✓ Customer registered successfully with ID:', regResult.user.id);

  // ── Test 2: Verify the account exists in PostgreSQL ─────────────────
  console.log('\n2. Verifying record in PostgreSQL (clothmart_db)...');
  const dbUser = await prisma.user.findUnique({
    where: { email: testEmail },
  });

  assert.ok(dbUser, 'User MUST exist in PostgreSQL database');
  assert.strictEqual(dbUser.id, regResult.user.id);
  assert.strictEqual(dbUser.name, testName);
  assert.strictEqual(dbUser.email, testEmail);
  assert.strictEqual(dbUser.role, 'CUSTOMER');
  assert.strictEqual(dbUser.isActive, true);
  console.log('   ✓ User verified directly in PostgreSQL users table');

  // ── Test 3: Verify password is stored as a bcrypt hash ─────────────
  console.log('\n3. Verifying bcrypt password hash in database...');
  assert.ok(dbUser.password.startsWith('$2a$') || dbUser.password.startsWith('$2b$'), 'Must be a bcrypt hash');
  const passwordMatches = await bcrypt.compare(rawPassword, dbUser.password);
  assert.strictEqual(passwordMatches, true, 'bcrypt.compare must return true');
  const wrongPasswordMatches = await bcrypt.compare('WrongPass123', dbUser.password);
  assert.strictEqual(wrongPasswordMatches, false, 'bcrypt.compare with wrong password must return false');
  console.log('   ✓ Stored password is confirmed secure bcrypt hash (salt rounds 12)');

  // ── Test 4: Attempt registration with duplicate email ──────────────
  console.log('\n4. Testing duplicate email rejection...');
  await assert.rejects(
    async () => {
      await authService.registerUser({
        name: 'Another Name',
        email: testEmail,
        password: rawPassword,
      });
    },
    (err) => {
      assert.strictEqual(err.statusCode, 409);
      assert.ok(err.message.includes('already exists'));
      return true;
    }
  );
  console.log('   ✓ Duplicate email rejected with 409 Conflict');

  // ── Test 5: Customer login with newly registered credentials ───────
  console.log('\n5. Testing login with newly registered customer...');
  const loginResult = await authService.loginUser({
    email: testEmail,
    password: rawPassword,
  });

  assert.ok(loginResult.token, 'Token returned on login');
  assert.strictEqual(loginResult.user.id, dbUser.id);
  assert.strictEqual(loginResult.user.role, 'CUSTOMER');
  console.log('   ✓ Customer logged in successfully with signed JWT');

  // ── Test 6: Verify Admin login still works ──────────────────────────
  console.log('\n6. Testing Admin login integrity (admin@gmail.com / Admin123)...');
  const adminLogin = await authService.loginUser({
    email: 'admin@gmail.com',
    password: 'Admin123',
  });

  assert.strictEqual(adminLogin.user.role, 'ADMIN');
  assert.strictEqual(adminLogin.user.email, 'admin@gmail.com');
  assert.ok(adminLogin.token);
  console.log('   ✓ Admin login verified with ADMIN role');

  console.log('\n====================================================');
  console.log('   PERMANENT REGISTRATION FIX VERIFIED SUCCESSFULLY!');
  console.log('====================================================\n');
}

main()
  .catch((err) => {
    console.error('✖ Verification failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
