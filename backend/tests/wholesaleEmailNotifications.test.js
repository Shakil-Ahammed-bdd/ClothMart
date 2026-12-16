// backend/tests/wholesaleEmailNotifications.test.js
// Real local TCP SMTP + PostgreSQL/Prisma + Express tests for Wholesale Application Email Notifications:
// 1. No email sent on Wholesale Application submission (PENDING)
// 2. Approval email sent on Admin approve + role promoted to WHOLESALE_CUSTOMER
// 3. Rejection email sent on Admin reject + includes Admin rejection reason
// 4. Duplicate approve / duplicate reject prevented (no duplicate emails)
// 5. Email delivery failure does NOT roll back DB status or role update
// 6. Rejected Retail customer retains CUSTOMER role

import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import 'dotenv/config';

import app from '../src/app.js';
import prisma from '../src/config/prismaClient.js';
import { setEmailTransporterOverride } from '../src/services/email/email.service.js';
import { buildWholesaleRejectedEmail } from '../src/services/email/emailTemplates.js';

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
      socket.write('220 localhost ClothMart Wholesale Test SMTP\r\n');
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

function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
}

test.before(async () => {
  const smtp = await startLocalSmtpServer();
  smtpServer = smtp.server;
  smtpPort = smtp.port;
  setEmailTransporterOverride(
    nodemailer.createTransport({ host: '127.0.0.1', port: smtpPort, secure: false, ignoreTLS: true })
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
    await prisma.notification.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.wholesaleApplication.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  smtpServer?.close();
  apiServer?.close();
  await prisma.$disconnect();
});

test('1. Wholesale rejection template omits reason block when no reason is provided', () => {
  const withReason = buildWholesaleRejectedEmail({
    name: 'Tariq',
    businessName: 'Tariq Textiles',
    reason: 'Trade license image was unreadable',
  });
  assert.equal(withReason.subject, 'Update on Your ClothMart Wholesale Application');
  assert.match(withReason.html, /Trade license image was unreadable/);

  const withoutReason = buildWholesaleRejectedEmail({
    name: 'Tariq',
    businessName: 'Tariq Textiles',
    reason: '',
  });
  assert.equal(withoutReason.subject, 'Update on Your ClothMart Wholesale Application');
  assert.ok(!withoutReason.html.includes('Rejection Reason'));
});

test('2. Submit sends NO email; Approve sends Approval email; Reject sends Rejection email; No duplicates; Failure tolerant', async () => {
  const ts = Date.now();
  const pwHash = await bcrypt.hash('Test@1234', 10);

  const adminUser = await prisma.user.create({
    data: { name: 'WS Admin', email: `wsadmin_${ts}@test.local`, password: pwHash, role: 'ADMIN' },
  });
  const applicant1 = await prisma.user.create({
    data: { name: 'Applicant One', email: `wsapp1_${ts}@test.local`, password: pwHash, role: 'CUSTOMER' },
  });
  const applicant2 = await prisma.user.create({
    data: { name: 'Applicant Two', email: `wsapp2_${ts}@test.local`, password: pwHash, role: 'CUSTOMER' },
  });
  const applicant3 = await prisma.user.create({
    data: { name: 'Applicant Three', email: `wsapp3_${ts}@test.local`, password: pwHash, role: 'CUSTOMER' },
  });
  createdUserIds.push(adminUser.id, applicant1.id, applicant2.id, applicant3.id);

  const adminToken = signToken(adminUser);
  const app1Token = signToken(applicant1);
  const app2Token = signToken(applicant2);
  const app3Token = signToken(applicant3);

  const makePayload = (idx) => ({
    businessName: `Dhaka Garments ${idx}`,
    contactPerson: `Applicant ${idx}`,
    businessEmail: `biz${idx}_${ts}@test.local`,
    phone: '01712345678',
    businessAddress: 'House 12, Mirpur 10, Dhaka',
    businessType: 'Retailer',
    description: 'Bulk seasonal apparel buyer across Dhaka outlets.',
  });

  // 1. Submit application -> saved as PENDING, ZERO emails sent
  const sub1 = await fetch(`${apiBaseUrl}/api/wholesale/apply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${app1Token}` },
    body: JSON.stringify(makePayload(1)),
  });
  assert.equal(sub1.status, 201);
  const sub1Json = await sub1.json();
  const app1Id = sub1Json.data.id;
  assert.equal(sub1Json.data.status, 'PENDING');

  const sub2 = await fetch(`${apiBaseUrl}/api/wholesale/apply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${app2Token}` },
    body: JSON.stringify(makePayload(2)),
  });
  assert.equal(sub2.status, 201);
  const app2Id = (await sub2.json()).data.id;

  const sub3 = await fetch(`${apiBaseUrl}/api/wholesale/apply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${app3Token}` },
    body: JSON.stringify(makePayload(3)),
  });
  assert.equal(sub3.status, 201);
  const app3Id = (await sub3.json()).data.id;

  await new Promise((r) => setTimeout(r, 200));
  assert.equal(capturedEmails.length, 0, 'No email should be sent on application submission');

  // 2. Admin approves Applicant 1 -> APPROVED + WHOLESALE_CUSTOMER + Approval Email sent
  const approveRes = await fetch(`${apiBaseUrl}/api/admin/wholesale-applications/${app1Id}/approve`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(approveRes.status, 200);

  await new Promise((r) => setTimeout(r, 200));
  const approvalMail = capturedEmails.find((e) => e.to.some((t) => t.includes(applicant1.email)));
  assert.ok(approvalMail, 'Approval email should be delivered to applicant1 registered email');
  assert.match(approvalMail.raw, /Your ClothMart Wholesale Account Has Been Approved!/);
  assert.match(approvalMail.raw, /Applicant One/);

  const dbUser1 = await prisma.user.findUnique({ where: { id: applicant1.id } });
  assert.equal(dbUser1.role, 'WHOLESALE_CUSTOMER');

  // Duplicate approval blocked (400), no duplicate email
  const countBeforeDupApprove = capturedEmails.length;
  const dupApprove = await fetch(`${apiBaseUrl}/api/admin/wholesale-applications/${app1Id}/approve`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(dupApprove.status, 400);
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(capturedEmails.length, countBeforeDupApprove);

  // 3. Admin rejects Applicant 2 with reason -> REJECTED + Retail role unchanged + Rejection Email with reason
  const rejectReason = 'Valid trade license number is required for wholesale verification.';
  const rejectRes = await fetch(`${apiBaseUrl}/api/admin/wholesale-applications/${app2Id}/reject`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ reason: rejectReason }),
  });
  assert.equal(rejectRes.status, 200);

  await new Promise((r) => setTimeout(r, 200));
  const rejectionMail = capturedEmails.find((e) => e.to.some((t) => t.includes(applicant2.email)));
  assert.ok(rejectionMail, 'Rejection email should be delivered to applicant2 registered email');
  assert.match(rejectionMail.raw, /Update on Your ClothMart Wholesale Application/);
  assert.match(rejectionMail.raw.replace(/=\r?\n/g, ''), new RegExp(rejectReason));

  const dbUser2 = await prisma.user.findUnique({ where: { id: applicant2.id } });
  assert.equal(dbUser2.role, 'CUSTOMER', 'Rejected applicant must remain CUSTOMER');

  // Duplicate rejection blocked (400), no duplicate email
  const countBeforeDupReject = capturedEmails.length;
  const dupReject = await fetch(`${apiBaseUrl}/api/admin/wholesale-applications/${app2Id}/reject`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ reason: 'Duplicate attempt' }),
  });
  assert.equal(dupReject.status, 400);
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(capturedEmails.length, countBeforeDupReject);

  // 4. Email delivery failure does NOT roll back DB approval status or role
  setEmailTransporterOverride(
    nodemailer.createTransport({ host: '127.0.0.1', port: 1, secure: false, connectionTimeout: 200 })
  );
  const approveFailMail = await fetch(`${apiBaseUrl}/api/admin/wholesale-applications/${app3Id}/approve`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(approveFailMail.status, 200);

  const dbApp3 = await prisma.wholesaleApplication.findUnique({ where: { id: app3Id } });
  const dbUser3 = await prisma.user.findUnique({ where: { id: applicant3.id } });
  assert.equal(dbApp3.status, 'APPROVED');
  assert.equal(dbUser3.role, 'WHOLESALE_CUSTOMER');
});
