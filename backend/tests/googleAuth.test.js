// backend/tests/googleAuth.test.js
// Automated tests for Retail-only Google OAuth Login, safe account linking,
// Wholesale/Admin role blocking, and local password compatibility.

import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import 'dotenv/config';

import app from '../src/app.js';
import prisma from '../src/config/prismaClient.js';
import {
  googleLoginUser,
  loginUser,
  verifyGoogleIdToken,
} from '../src/services/auth.service.js';

let apiServer;
let apiBaseUrl;
const createdUserIds = [];

test.before(async () => {
  await new Promise((resolve) => {
    apiServer = app.listen(0, '127.0.0.1', () => {
      const addr = apiServer.address();
      apiBaseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (createdUserIds.length) {
    await prisma.wholesaleApplication.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  apiServer?.close();
  await prisma.$disconnect();
});

test('1. POST /api/auth/google rejects missing idToken with 422', async () => {
  const res = await fetch(`${apiBaseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert.equal(res.status, 422);
});

test('2. verifyGoogleIdToken rejects invalid token format and missing client ID', async () => {
  const prevClientId = process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_ID;
  await assert.rejects(() => verifyGoogleIdToken('abc.def.ghi'), /not configured/i);

  process.env.GOOGLE_CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
  await assert.rejects(() => verifyGoogleIdToken('not-a-jwt'), /Invalid Google ID token/i);

  if (prevClientId !== undefined) process.env.GOOGLE_CLIENT_ID = prevClientId;
  else delete process.env.GOOGLE_CLIENT_ID;
});

test('3. Google login creates new RETAIL (CUSTOMER) user, links safely, and blocks WHOLESALE/ADMIN', async () => {
  const ts = Date.now();
  const pwHash = await bcrypt.hash('Password123', 10);

  // 3a. New Google Retail user
  const newEmail = `gretail_${ts}@test.local`;
  const newRes = await googleLoginUser(
    { idToken: 'verified-new-retail' },
    async () => ({
      sub: `google-sub-new-${ts}`,
      email: newEmail,
      email_verified: true,
      name: 'Google Retail User',
      picture: 'https://example.com/avatar.png',
    })
  );
  createdUserIds.push(newRes.user.id);
  assert.equal(newRes.user.role, 'CUSTOMER');
  assert.equal(newRes.user.authProvider, 'GOOGLE');
  assert.equal(newRes.user.emailVerified, true);
  assert.ok(newRes.token);

  // Google-only user cannot log in with password
  await assert.rejects(
    () => loginUser({ email: newEmail, password: 'Password123' }),
    /uses Google Sign-In/i
  );

  // 3b. Existing LOCAL Retail user -> safe account linking without duplicate
  const localEmail = `lretail_${ts}@test.local`;
  const existingLocal = await prisma.user.create({
    data: {
      name: 'Local Retail User',
      email: localEmail,
      password: pwHash,
      role: 'CUSTOMER',
      authProvider: 'LOCAL',
    },
  });
  createdUserIds.push(existingLocal.id);

  const linkedRes = await googleLoginUser(
    { idToken: 'verified-link-retail' },
    async () => ({
      sub: `google-sub-local-${ts}`,
      email: localEmail,
      email_verified: true,
      name: 'Local Retail User',
    })
  );
  assert.equal(linkedRes.user.id, existingLocal.id);
  assert.equal(linkedRes.user.role, 'CUSTOMER');

  // Same email with a different googleId is rejected (409)
  await assert.rejects(
    () =>
      googleLoginUser({ idToken: 'different-sub' }, async () => ({
        sub: `google-sub-other-${ts}`,
        email: localEmail,
        email_verified: true,
      })),
    /already linked to a different Google account/i
  );

  // Local password login still works after linking
  const localPasswordLogin = await loginUser({ email: localEmail, password: 'Password123' });
  assert.equal(localPasswordLogin.user.id, existingLocal.id);

  // 3c. Unverified email rejected (401)
  await assert.rejects(
    () =>
      googleLoginUser({ idToken: 'unverified' }, async () => ({
        sub: `google-sub-unver-${ts}`,
        email: `unver_${ts}@test.local`,
        email_verified: false,
      })),
    /must be verified/i
  );

  // 3d. WHOLESALE_CUSTOMER strictly blocked (403) and role unchanged
  const wsEmail = `gwhole_${ts}@test.local`;
  const wsUser = await prisma.user.create({
    data: {
      name: 'Wholesale User',
      email: wsEmail,
      password: pwHash,
      role: 'WHOLESALE_CUSTOMER',
      authProvider: 'LOCAL',
    },
  });
  createdUserIds.push(wsUser.id);

  await assert.rejects(
    () =>
      googleLoginUser({ idToken: 'ws-attempt' }, async () => ({
        sub: `google-sub-ws-${ts}`,
        email: wsEmail,
        email_verified: true,
      })),
    /only available for Retail Customer accounts/i
  );
  const wsAfter = await prisma.user.findUnique({ where: { id: wsUser.id } });
  assert.equal(wsAfter.role, 'WHOLESALE_CUSTOMER');

  // 3e. ADMIN strictly blocked (403) and role unchanged
  const adminEmail = `gadmin_${ts}@test.local`;
  const adminUser = await prisma.user.create({
    data: {
      name: 'Admin User',
      email: adminEmail,
      password: pwHash,
      role: 'ADMIN',
      authProvider: 'LOCAL',
    },
  });
  createdUserIds.push(adminUser.id);

  await assert.rejects(
    () =>
      googleLoginUser({ idToken: 'admin-attempt' }, async () => ({
        sub: `google-sub-admin-${ts}`,
        email: adminEmail,
        email_verified: true,
      })),
    /only available for Retail Customer accounts/i
  );
  const adminAfter = await prisma.user.findUnique({ where: { id: adminUser.id } });
  assert.equal(adminAfter.role, 'ADMIN');
});
