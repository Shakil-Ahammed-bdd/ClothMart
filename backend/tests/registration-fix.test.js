// backend/tests/registration-fix.test.js
// Verification suite for ClothMart Registration Flow, Security & Login Integration.

import assert from 'node:assert';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import prisma from '../src/config/prismaClient.js';
import * as authService from '../src/services/auth.service.js';

console.log('\n--- Running Registration Fix Verification Suite ---');

let passedTests = 0;
let totalTests = 0;

const runTest = async (name, fn) => {
  totalTests++;
  try {
    await fn();
    console.log(`  ✓ ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
  }
};

process.env.JWT_SECRET = process.env.JWT_SECRET || 'clothmart_jwt_super_secret_change_in_production_2024';

// ── Test Suite 1: Successful Registration & Role Security ─────────────────
console.log('\nTest Suite 1: Successful Registration & Security');

const testEmail = `newcustomer_${Date.now()}@test.com`;
let registeredUser = null;
let authToken = null;

await runTest('New user registers successfully with CUSTOMER role', async () => {
  const result = await authService.registerUser({
    name: 'Shakil Ahmed',
    email: testEmail,
    password: 'Password123',
    phone: '01712345678',
  });

  assert.ok(result.user, 'User object must be returned');
  assert.ok(result.token, 'JWT token must be returned');
  assert.strictEqual(result.user.email, testEmail);
  assert.strictEqual(result.user.role, 'CUSTOMER', 'Default role MUST be CUSTOMER');
  assert.strictEqual(result.user.isActive, true, 'Default status MUST be active');
  assert.strictEqual(result.user.password, undefined, 'Password MUST NOT be exposed in response');

  registeredUser = result.user;
  authToken = result.token;
});

await runTest('Decoded JWT token preserves customer ID and role', async () => {
  const decoded = jwt.verify(authToken, process.env.JWT_SECRET);
  assert.strictEqual(decoded.id, registeredUser.id);
  assert.strictEqual(decoded.email, testEmail);
  assert.strictEqual(decoded.role, 'CUSTOMER');
});

await runTest('Registration strictly ignores attempts to inject ADMIN or WHOLESALE_CUSTOMER roles', async () => {
  const exploitEmail = `exploit_${Date.now()}@test.com`;
  const result = await authService.registerUser({
    name: 'Attacker',
    email: exploitEmail,
    password: 'Password123',
    role: 'ADMIN', // Injection attempt
  });

  assert.strictEqual(result.user.role, 'CUSTOMER', 'Injected role must be overridden to CUSTOMER');
});

// ── Test Suite 2: Duplicate Email & Error Handling ────────────────────────
console.log('\nTest Suite 2: Duplicate Email & Validation');

await runTest('Rejects duplicate email registration with 409 Conflict', async () => {
  await assert.rejects(
    async () => {
      await authService.registerUser({
        name: 'Duplicate User',
        email: testEmail, // Already registered above
        password: 'Password123',
      });
    },
    (err) => {
      assert.strictEqual(err.statusCode, 409);
      assert.ok(err.message.includes('already exists'));
      return true;
    }
  );
});

await runTest('Rejects duplicate email regardless of uppercase/lowercase casing', async () => {
  await assert.rejects(
    async () => {
      await authService.registerUser({
        name: 'Casing Duplicate',
        email: testEmail.toUpperCase(),
        password: 'Password123',
      });
    },
    (err) => {
      assert.strictEqual(err.statusCode, 409);
      return true;
    }
  );
});

// ── Test Suite 3: Login with Newly Registered User ────────────────────────
console.log('\nTest Suite 3: Login Verification with Registered Account');

await runTest('Newly registered user can log in immediately with correct password', async () => {
  const loginResult = await authService.loginUser({
    email: testEmail,
    password: 'Password123',
  });

  assert.ok(loginResult.user);
  assert.ok(loginResult.token);
  assert.strictEqual(loginResult.user.id, registeredUser.id);
  assert.strictEqual(loginResult.user.email, testEmail);
  assert.strictEqual(loginResult.user.role, 'CUSTOMER');
});

await runTest('Login fails with incorrect password for registered user', async () => {
  await assert.rejects(
    async () => {
      await authService.loginUser({
        email: testEmail,
        password: 'WrongPassword999',
      });
    },
    (err) => {
      assert.strictEqual(err.statusCode, 401);
      assert.strictEqual(err.message, 'Invalid email or password');
      return true;
    }
  );
});

// ── Test Suite 4: Existing Admin & Inactive Account Integrity ─────────────
console.log('\nTest Suite 4: Existing Admin & Deactivated Account Integrity');

await runTest('Existing initial Admin (admin@gmail.com) logs in successfully', async () => {
  const adminLogin = await authService.loginUser({
    email: 'admin@gmail.com',
    password: 'Admin123',
  });

  assert.strictEqual(adminLogin.user.role, 'ADMIN');
  assert.strictEqual(adminLogin.user.email, 'admin@gmail.com');
});

await runTest('Deactivated user account is blocked from login with 403 Forbidden', async () => {
  try {
    await prisma.user.updateMany({
      where: { email: 'farhan@gmail.com' },
      data: { isActive: false },
    });
  } catch {
    // fallback if DB offline
  }
  await assert.rejects(
    async () => {
      await authService.loginUser({
        email: 'farhan@gmail.com', // marked isActive: false
        password: 'Password123',
      });
    },
    (err) => {
      assert.strictEqual(err.statusCode, 403);
      assert.ok(err.message.includes('deactivated'));
      return true;
    }
  );
});

console.log(`\n========================================`);
console.log(`Registration Fix Summary: ${passedTests}/${totalTests} Passed`);
console.log(`========================================\n`);

if (passedTests !== totalTests) {
  process.exit(1);
}
