// backend/tests/registration-http.test.js
// Verification of HTTP endpoints for Registration, Validation, Duplicate handling, and Login.

import assert from 'node:assert';
import app from '../src/app.js';

console.log('\n--- Running Registration HTTP Endpoint Verification ---');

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

// Start a lightweight test server
let server;
let baseUrl;

await new Promise((resolve) => {
  server = app.listen(0, '127.0.0.1', () => {
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}/api`;
    resolve();
  });
});

const uniqueEmail = `http_user_${Date.now()}@test.com`;

// ── Test 1: Successful Registration Endpoint ──────────────────
await runTest('POST /api/auth/register succeeds with 201 Created', async () => {
  const res = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Tamim Iqbal',
      email: uniqueEmail,
      password: 'Password123',
      phone: '01712345678',
    }),
  });

  const json = await res.json();
  assert.strictEqual(res.status, 201, `Status should be 201, got ${res.status}`);
  assert.strictEqual(json.success, true);
  assert.ok(json.data.user);
  assert.ok(json.data.token);
  assert.strictEqual(json.data.user.role, 'CUSTOMER');
  assert.strictEqual(json.data.user.email, uniqueEmail.toLowerCase());
  assert.strictEqual(json.data.user.password, undefined);
});

// ── Test 2: Duplicate Email Endpoint ──────────────────────────
await runTest('POST /api/auth/register with duplicate email returns 409 Conflict', async () => {
  const res = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Tamim Clone',
      email: uniqueEmail,
      password: 'Password123',
    }),
  });

  const json = await res.json();
  assert.strictEqual(res.status, 409);
  assert.strictEqual(json.success, false);
  assert.ok(json.message.includes('already exists'));
});

// ── Test 3: Validation Error on Invalid Email ─────────────────
await runTest('POST /api/auth/register with invalid email returns 422 Unprocessable Entity', async () => {
  const res = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Tamim Iqbal',
      email: 'invalid-email-format',
      password: 'Password123',
    }),
  });

  const json = await res.json();
  assert.strictEqual(res.status, 422);
  assert.strictEqual(json.success, false);
  assert.ok(Array.isArray(json.errors));
  const emailErr = json.errors.find((e) => e.path === 'email');
  assert.ok(emailErr);
});

// ── Test 4: Validation Error on Weak Password ─────────────────
await runTest('POST /api/auth/register with weak password returns 422', async () => {
  const res = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Tamim Iqbal',
      email: `weak_${Date.now()}@test.com`,
      password: 'short', // less than 8 chars, no uppercase, no numbers
    }),
  });

  const json = await res.json();
  assert.strictEqual(res.status, 422);
  assert.strictEqual(json.success, false);
  const passErr = json.errors.find((e) => e.path === 'password');
  assert.ok(passErr);
});

// ── Test 5: Login with newly registered user ──────────────────
await runTest('POST /api/auth/login succeeds with 200 OK for newly registered user', async () => {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: uniqueEmail,
      password: 'Password123',
    }),
  });

  const json = await res.json();
  assert.strictEqual(res.status, 200);
  assert.strictEqual(json.success, true);
  assert.strictEqual(json.data.user.role, 'CUSTOMER');
  assert.ok(json.data.token);
});

// ── Test 6: Existing Admin Login ──────────────────────────────
await runTest('POST /api/auth/login succeeds with 200 OK for admin@gmail.com', async () => {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'admin@gmail.com',
      password: 'Admin123',
    }),
  });

  const json = await res.json();
  assert.strictEqual(res.status, 200);
  assert.strictEqual(json.success, true);
  assert.strictEqual(json.data.user.role, 'ADMIN');
});

// Close server
await new Promise((resolve) => server.close(resolve));

console.log(`\n========================================`);
console.log(`Registration HTTP Summary: ${passedTests}/${totalTests} Passed`);
console.log(`========================================\n`);

if (passedTests !== totalTests) {
  process.exit(1);
}
