// backend/tests/universalForgotPasswordAudit.test.js
// Focused audit test for Universal Forgot Password across CUSTOMER, WHOLESALE_CUSTOMER, and ADMIN,
// role preservation, protected route access after reset, bcrypt hashing, rate limiting, and local SMTP delivery.

import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import 'dotenv/config';

import app from '../src/app.js';
import prisma from '../src/config/prismaClient.js';
import { setEmailTransporterOverride } from '../src/services/email/email.service.js';

let smtpServer;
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
      socket.write('220 localhost ClothMart Audit SMTP\r\n');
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
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function extractOtp(raw) {
  const cleaned = raw.replace(/=\r?\n/g, '');
  const match = cleaned.match(/One-Time Verification Code[\s\S]*?(\d{6})|OTP is:\s*(\d{6})/i);
  return match ? (match[1] || match[2]) : null;
}

test.before(async () => {
  const smtp = await startLocalSmtpServer();
  smtpServer = smtp.server;
  setEmailTransporterOverride(
    nodemailer.createTransport({ host: '127.0.0.1', port: smtp.port, secure: false, ignoreTLS: true })
  );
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
    await prisma.wholesaleApplication.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.passwordResetOtp.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  smtpServer?.close();
  apiServer?.close();
  await prisma.$disconnect();
});

test('Audit 1: All 3 roles complete OTP reset, preserve roles, pass protected route RBAC, and receive emails', async () => {
  const ts = Date.now();
  const initialHash = await bcrypt.hash('AuditOld123', 10);

  const retail = await prisma.user.create({
    data: { name: 'Audit Retail', email: `audit_retail_${ts}@test.local`, password: initialHash, role: 'CUSTOMER' },
  });
  const wholesale = await prisma.user.create({
    data: {
      name: 'Audit Wholesale',
      email: `audit_ws_${ts}@test.local`,
      password: initialHash,
      role: 'WHOLESALE_CUSTOMER',
      wholesaleApplication: {
        create: {
          businessName: 'Audit Apparel Ltd',
          contactPerson: 'Audit Wholesale',
          businessEmail: `audit_ws_${ts}@test.local`,
          phone: '01811223344',
          businessAddress: 'Tejgaon, Dhaka',
          businessType: 'Retailer',
          description: 'Audit wholesale test business',
          status: 'APPROVED',
        },
      },
    },
  });
  const admin = await prisma.user.create({
    data: { name: 'Audit Admin', email: `audit_admin_${ts}@test.local`, password: initialHash, role: 'ADMIN' },
  });
  createdUserIds.push(retail.id, wholesale.id, admin.id);

  const tokens = {};
  for (const u of [retail, wholesale, admin]) {
    const reqRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: u.email }),
    });
    assert.equal(reqRes.status, 200);

    const otpMail = capturedEmails.find(
      (e) => e.to.some((t) => t.includes(u.email)) && /Password Reset Request/i.test(e.raw)
    );
    assert.ok(otpMail, `OTP email delivered for ${u.role}`);
    const otp = extractOtp(otpMail.raw);
    assert.ok(otp && /^\d{6}$/.test(otp));

    const verifyRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: u.email, otp }),
    });
    assert.equal(verifyRes.status, 200);
    const { resetToken } = (await verifyRes.json()).data;

    const resetRes = await fetch(`${apiBaseUrl}/api/auth/forgot-password/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: u.email, resetToken, newPassword: 'AuditNew123' }),
    });
    assert.equal(resetRes.status, 200);

    // Verify bcrypt hash stored in DB & role unchanged
    const updatedUser = await prisma.user.findUnique({ where: { id: u.id } });
    assert.equal(updatedUser.role, u.role);
    assert.ok(updatedUser.password.startsWith('$2'));
    assert.equal(await bcrypt.compare('AuditNew123', updatedUser.password), true);

    // Wait briefly for Password Changed email
    await new Promise((r) => setTimeout(r, 150));
    const changedMail = capturedEmails.find(
      (e) => e.to.some((t) => t.includes(u.email)) && /Password Changed Successfully/i.test(e.raw)
    );
    assert.ok(changedMail, `Password Changed email delivered for ${u.role}`);

    // Login with new password
    const loginRes = await fetch(`${apiBaseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: u.email, password: 'AuditNew123' }),
    });
    assert.equal(loginRes.status, 200);
    const loginJson = await loginRes.json();
    assert.equal(loginJson.data.user.role, u.role);
    tokens[u.role] = loginJson.data.token;
  }

  // Protected route RBAC verification after password reset
  const adminStatsAsAdmin = await fetch(`${apiBaseUrl}/api/admin/dashboard-stats`, {
    headers: { Authorization: `Bearer ${tokens.ADMIN}` },
  });
  assert.equal(adminStatsAsAdmin.status, 200);

  const adminStatsAsRetail = await fetch(`${apiBaseUrl}/api/admin/dashboard-stats`, {
    headers: { Authorization: `Bearer ${tokens.CUSTOMER}` },
  });
  assert.equal(adminStatsAsRetail.status, 403);

  const wsCatsAsWholesale = await fetch(`${apiBaseUrl}/api/wholesale/categories`, {
    headers: { Authorization: `Bearer ${tokens.WHOLESALE_CUSTOMER}` },
  });
  assert.equal(wsCatsAsWholesale.status, 200);

  const wsCatsAsRetail = await fetch(`${apiBaseUrl}/api/wholesale/categories`, {
    headers: { Authorization: `Bearer ${tokens.CUSTOMER}` },
  });
  assert.equal(wsCatsAsRetail.status, 403);

  const myOrdersAsRetail = await fetch(`${apiBaseUrl}/api/orders/my-orders`, {
    headers: { Authorization: `Bearer ${tokens.CUSTOMER}` },
  });
  assert.equal(myOrdersAsRetail.status, 200);
});

test('Audit 2: IP rate limiting enforces 429 on excessive /forgot-password/request calls', async () => {
  // Already made 3 requests in Audit 1; max is 10 per 15 min window
  let got429 = false;
  for (let i = 0; i < 10; i++) {
    const res = await fetch(`${apiBaseUrl}/api/auth/forgot-password/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `ratelimit_${i}@test.local` }),
    });
    if (res.status === 429) {
      got429 = true;
      break;
    }
  }
  assert.equal(got429, true, 'Rate limiter should return 429 after exceeding max requests');
});
