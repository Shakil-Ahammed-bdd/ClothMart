// backend/tests/emailAndOtpReset.test.js
// Real TCP SMTP + PostgreSQL/Prisma + Express integration tests for:
// 1. Registration Confirmation Email (non-blocking, failure-tolerant)
// 2. Forgot Password 6-digit OTP flow (hashing, 5-min expiry, 60s cooldown, 5 max attempts,
//    old OTP invalidation on resend, single-use resetToken, password update & notification)

import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import 'dotenv/config';

process.env.DISABLE_RATE_LIMIT = 'true';

import app from '../src/app.js';
import prisma from '../src/config/prismaClient.js';
import { setEmailTransporterOverride } from '../src/services/email/email.service.js';
import { hashOtpOrToken } from '../src/services/passwordReset.service.js';

let smtpServer;
let smtpPort;
let apiServer;
let apiBaseUrl;
const capturedEmails = [];
const createdUserIds = [];

function startLocalSmtpServer() {
  return new Promise((resolve) => {
    const server = net.createServer((socket) => {
      let dataMode = false;
      let mailTo = [];
      let rawData = '';
      let buffer = '';

      socket.write('220 localhost ClothMart Test SMTP\r\n');

      socket.on('data', (chunk) => {
        buffer += chunk.toString('utf8');
        while (buffer.length > 0) {
          if (dataMode) {
            const endIdx = buffer.indexOf('\r\n.\r\n');
            if (endIdx === -1) break;
            rawData += buffer.slice(0, endIdx);
            buffer = buffer.slice(endIdx + 5);
            dataMode = false;
            capturedEmails.push({ to: [...mailTo], raw: rawData });
            mailTo = [];
            rawData = '';
            socket.write('250 2.0.0 OK queued\r\n');
          } else {
            const lineEnd = buffer.indexOf('\r\n');
            if (lineEnd === -1) break;
            const line = buffer.slice(0, lineEnd);
            buffer = buffer.slice(lineEnd + 2);
            const upper = line.toUpperCase();
            if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
              socket.write('250-localhost\r\n250 OK\r\n');
            } else if (upper.startsWith('MAIL FROM:')) {
              socket.write('250 2.1.0 OK\r\n');
            } else if (upper.startsWith('RCPT TO:')) {
              mailTo.push(line.slice(8).trim());
              socket.write('250 2.1.5 OK\r\n');
            } else if (upper === 'DATA') {
              dataMode = true;
              socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
            } else if (upper === 'QUIT') {
              socket.write('221 2.0.0 Bye\r\n');
              socket.end();
            } else {
              socket.write('250 OK\r\n');
            }
          }
        }
      });
    });

    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

function extractOtpFromRawEmail(raw) {
  const cleaned = raw.replace(/=\r?\n/g, '');
  const match = cleaned.match(/One-Time Verification Code[\s\S]*?(\d{6})|OTP is:\s*(\d{6})/i);
  return match ? (match[1] || match[2]) : null;
}

test.before(async () => {
  const smtp = await startLocalSmtpServer();
  smtpServer = smtp.server;
  smtpPort = smtp.port;

  const transporter = nodemailer.createTransport({
    host: '127.0.0.1',
    port: smtpPort,
    secure: false,
    ignoreTLS: true,
  });
  setEmailTransporterOverride(transporter);

  await new Promise((resolve) => {
    apiServer = app.listen(0, '127.0.0.1', () => {
      apiBaseUrl = `http://127.0.0.1:${apiServer.address().port}`;
      resolve();
    });
  });
});

test.after(async () => {
  setEmailTransporterOverride(null);
  if (createdUserIds.length) {
    await prisma.passwordResetOtp.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  smtpServer?.close();
  apiServer?.close();
  await prisma.$disconnect();
});

test('1. Registration sends Welcome email, allows immediate login, and survives email failure', async () => {
  const ts = Date.now();
  const email1 = `welcome_${ts}@test.local`;

  const regRes = await fetch(`${apiBaseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Welcome Tester',
      email: email1,
      password: 'Password123',
      phone: '01712345678',
    }),
  });
  assert.equal(regRes.status, 201);
  const regJson = await regRes.json();
  createdUserIds.push(regJson.data.user.id);
  assert.equal(regJson.data.user.role, 'CUSTOMER');
  assert.ok(regJson.data.token);

  // Wait briefly for non-blocking welcome email over local TCP SMTP
  await new Promise((r) => setTimeout(r, 250));
  const welcomeMail = capturedEmails.find((e) => e.to.some((t) => t.includes(email1)));
  assert.ok(welcomeMail, 'Welcome email should be delivered via SMTP');
  assert.match(welcomeMail.raw, /Welcome to ClothMart/i);

  // Duplicate email conflict
  const dupRes = await fetch(`${apiBaseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Dup', email: email1, password: 'Password123' }),
  });
  assert.equal(dupRes.status, 409);

  // Immediate manual login without email verification
  const loginRes = await fetch(`${apiBaseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email1, password: 'Password123' }),
  });
  assert.equal(loginRes.status, 200);

  // Email failure tolerance: point transporter at closed port
  setEmailTransporterOverride(
    nodemailer.createTransport({ host: '127.0.0.1', port: 1, secure: false, connectionTimeout: 200 })
  );
  const email2 = `failmail_${ts}@test.local`;
  const regFailRes = await fetch(`${apiBaseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Resilient User', email: email2, password: 'Password123' }),
  });
  assert.equal(regFailRes.status, 201);
  const regFailJson = await regFailRes.json();
  createdUserIds.push(regFailJson.data.user.id);

  // Restore working local SMTP transporter
  setEmailTransporterOverride(
    nodemailer.createTransport({ host: '127.0.0.1', port: smtpPort, secure: false, ignoreTLS: true })
  );
});

test('2. Forgot Password OTP flow (generic unknown email, hashed OTP, cooldown, max attempts, expiry, reset, old password rejected)', async () => {
  const ts = Date.now();
  const email = `resetflow_${ts}@test.local`;

  const regRes = await fetch(`${apiBaseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Reset User', email, password: 'OldPassword123' }),
  });
  assert.equal(regRes.status, 201);
  const regJson = await regRes.json();
  const userId = regJson.data.user.id;
  createdUserIds.push(userId);

  await new Promise((r) => setTimeout(r, 200));
  capturedEmails.length = 0;

  // Unknown email returns generic 200 without sending email
  const unknownRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `nonexistent_${ts}@test.local` }),
  });
  assert.equal(unknownRes.status, 200);
  assert.equal(capturedEmails.length, 0);

  // Valid registered email requests OTP
  const reqRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  assert.equal(reqRes.status, 200);
  assert.equal(capturedEmails.length, 1);

  const otp1 = extractOtpFromRawEmail(capturedEmails[0].raw);
  assert.ok(otp1 && /^\d{6}$/.test(otp1), 'Email should contain 6-digit OTP');

  // Verify DB stores hashed OTP (not plaintext)
  const dbOtp1 = await prisma.passwordResetOtp.findFirst({
    where: { userId, invalidatedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  assert.ok(dbOtp1);
  assert.notEqual(dbOtp1.otpHash, otp1);
  assert.equal(dbOtp1.otpHash, hashOtpOrToken(otp1));

  // Resend cooldown enforced within 60 seconds
  const cooldownRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  assert.equal(cooldownRes.status, 429);

  // Simulate cooldown elapsed -> resend invalidates old OTP
  await prisma.passwordResetOtp.update({
    where: { id: dbOtp1.id },
    data: { resendAvailableAt: new Date(Date.now() - 1000) },
  });
  const resendRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  assert.equal(resendRes.status, 200);
  const otp2 = extractOtpFromRawEmail(capturedEmails[1].raw);
  assert.ok(otp2 && /^\d{6}$/.test(otp2));

  const oldOtpAfterResend = await prisma.passwordResetOtp.findUnique({ where: { id: dbOtp1.id } });
  assert.ok(oldOtpAfterResend.invalidatedAt, 'Old OTP must be invalidated on resend');

  // Max 5 incorrect attempts enforced
  const wrongOtp = otp2 === '000000' ? '111111' : '000000';
  for (let i = 1; i <= 4; i++) {
    const badRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp: wrongOtp }),
    });
    assert.equal(badRes.status, 400);
  }
  const fifthBad = await fetch(`${apiBaseUrl}/api/auth/forgot-password/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: wrongOtp }),
  });
  assert.equal(fifthBad.status, 429);

  // Bypass cooldown to request fresh OTP3 and verify expiry check
  await prisma.passwordResetOtp.updateMany({
    where: { userId },
    data: { resendAvailableAt: new Date(Date.now() - 1000) },
  });
  await fetch(`${apiBaseUrl}/api/auth/forgot-password/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const otp3 = extractOtpFromRawEmail(capturedEmails[2].raw);
  const dbOtp3 = await prisma.passwordResetOtp.findFirst({
    where: { userId, invalidatedAt: null },
    orderBy: { createdAt: 'desc' },
  });

  // Force expiry and verify rejection
  await prisma.passwordResetOtp.update({
    where: { id: dbOtp3.id },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  const expiredRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: otp3 }),
  });
  assert.equal(expiredRes.status, 400);

  // Request OTP4 and complete full happy path
  await prisma.passwordResetOtp.updateMany({
    where: { userId },
    data: { resendAvailableAt: new Date(Date.now() - 1000) },
  });
  await fetch(`${apiBaseUrl}/api/auth/forgot-password/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const otp4 = extractOtpFromRawEmail(capturedEmails[3].raw);

  // Reset without verifying OTP must fail
  const noAuthReset = await fetch(`${apiBaseUrl}/api/auth/forgot-password/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, resetToken: 'forged-token', newPassword: 'NewPassword123' }),
  });
  assert.equal(noAuthReset.status, 400);

  // Verify OTP4
  const verifyRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: otp4 }),
  });
  assert.equal(verifyRes.status, 200);
  const verifyJson = await verifyRes.json();
  const { resetToken } = verifyJson.data;
  assert.ok(resetToken);

  // OTP reuse prevented
  const reuseOtpRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: otp4 }),
  });
  assert.equal(reuseOtpRes.status, 400);

  // Weak password rejected
  const weakReset = await fetch(`${apiBaseUrl}/api/auth/forgot-password/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, resetToken, newPassword: 'weak' }),
  });
  assert.equal(weakReset.status, 422);

  // Valid password reset succeeds
  const resetRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, resetToken, newPassword: 'NewPassword123' }),
  });
  assert.equal(resetRes.status, 200);

  // Reset token reuse prevented
  const reuseTokenRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, resetToken, newPassword: 'AnotherPassword123' }),
  });
  assert.equal(reuseTokenRes.status, 400);

  // Password changed notification email delivered
  await new Promise((r) => setTimeout(r, 200));
  const changedMail = capturedEmails[4];
  assert.ok(changedMail && /Password Changed Successfully/i.test(changedMail.raw));

  // Old password rejected, new password accepted
  const oldLogin = await fetch(`${apiBaseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'OldPassword123' }),
  });
  assert.equal(oldLogin.status, 401);

  const newLogin = await fetch(`${apiBaseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'NewPassword123' }),
  });
  assert.equal(newLogin.status, 200);
});

test('3. Universal Forgot Password works for CUSTOMER, WHOLESALE_CUSTOMER, and ADMIN without changing roles or allowing cross-account reset', async () => {
  const ts = Date.now();
  const oldHash = await bcrypt.hash('InitialPass123', 10);
  const roles = [
    { role: 'CUSTOMER', email: `u_retail_${ts}@test.local`, name: 'Universal Retail' },
    { role: 'WHOLESALE_CUSTOMER', email: `u_wholesale_${ts}@test.local`, name: 'Universal Wholesale' },
    { role: 'ADMIN', email: `u_admin_${ts}@test.local`, name: 'Universal Admin' },
  ];

  const users = [];
  for (const r of roles) {
    const u = await prisma.user.create({
      data: { name: r.name, email: r.email, password: oldHash, role: r.role, isActive: true },
    });
    createdUserIds.push(u.id);
    users.push(u);
  }

  for (const u of users) {
    capturedEmails.length = 0;

    const reqRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: u.email }),
    });
    assert.equal(reqRes.status, 200);

    const otpMail = capturedEmails.find(
      (e) => e.to.some((t) => t.includes(u.email)) && /Password Reset Request/i.test(e.raw)
    );
    assert.ok(otpMail, `OTP email should be sent for ${u.role}`);

    const otp = extractOtpFromRawEmail(otpMail.raw);
    assert.ok(otp && /^\d{6}$/.test(otp));

    const verifyRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: u.email, otp }),
    });
    assert.equal(verifyRes.status, 200);
    const { resetToken } = (await verifyRes.json()).data;
    assert.ok(resetToken);

    // Cross-account reset attempt with another user's email must be rejected
    const otherUser = users.find((x) => x.id !== u.id);
    const crossRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: otherUser.email,
        resetToken,
        newPassword: 'HackedPassword123',
      }),
    });
    assert.equal(crossRes.status, 400);

    // Valid reset for the owning account
    const resetRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: u.email,
        resetToken,
        newPassword: 'UpdatedPass123',
      }),
    });
    assert.equal(resetRes.status, 200);

    // Verify role is preserved and new password logs in
    const dbUser = await prisma.user.findUnique({ where: { id: u.id } });
    assert.equal(dbUser.role, u.role);

    const loginRes = await fetch(`${apiBaseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: u.email, password: 'UpdatedPass123' }),
    });
    assert.equal(loginRes.status, 200);
    const loginJson = await loginRes.json();
    assert.equal(loginJson.data.user.role, u.role);
  }
});
