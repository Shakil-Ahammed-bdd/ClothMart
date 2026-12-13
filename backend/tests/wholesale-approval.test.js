// backend/tests/wholesale-approval.test.js
// Verification suite for ClothMart Phase 2: Wholesale Application & Approval System.

import assert from 'node:assert';
import jwt from 'jsonwebtoken';
import prisma from '../src/config/prismaClient.js';
import { adminOnly, wholesaleOrAdmin } from '../src/middlewares/adminMiddleware.js';
import * as wholesaleService from '../src/services/wholesale.service.js';
import * as notificationService from '../src/services/notification.service.js';
import { getWholesaleProducts } from '../src/services/product.service.js';

const JWT_SECRET = process.env.JWT_SECRET || 'clothmart-jwt-secret-key-2024-secure';

console.log('\n--- Running ClothMart Phase 2 Wholesale Application & Approval Tests ---');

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

const adminUser = {
  id: 1,
  name: 'Admin',
  email: 'admin@gmail.com',
  role: 'ADMIN',
};

let customerUser = {
  id: 10,
  name: 'Tanvir Hossain',
  email: 'tanvir_phase2@example.com',
  role: 'CUSTOMER',
};

let rejectTestUser = {
  id: 25,
  name: 'Saadman Sakib',
  email: 'saadman@shop.com',
  role: 'CUSTOMER',
};

let adminSelfUser = {
  id: 999,
  name: 'Admin Self Test',
  email: 'admin_self_test@example.com',
  role: 'CUSTOMER',
};

try {
  const cUser = await prisma.user.upsert({
    where: { email: customerUser.email },
    update: { role: 'CUSTOMER' },
    create: {
      name: customerUser.name,
      email: customerUser.email,
      password: 'SamplePassword123',
      role: 'CUSTOMER',
      isActive: true,
    },
  });
  customerUser.id = cUser.id;
  await prisma.wholesaleApplication.deleteMany({ where: { userId: cUser.id } });
  await prisma.notification.deleteMany({ where: { userId: cUser.id } });

  const rUser = await prisma.user.upsert({
    where: { email: rejectTestUser.email },
    update: { role: 'CUSTOMER' },
    create: {
      name: rejectTestUser.name,
      email: rejectTestUser.email,
      password: 'SamplePassword123',
      role: 'CUSTOMER',
      isActive: true,
    },
  });
  rejectTestUser.id = rUser.id;
  await prisma.wholesaleApplication.deleteMany({ where: { userId: rUser.id } });
  await prisma.notification.deleteMany({ where: { userId: rUser.id } });

  const sUser = await prisma.user.upsert({
    where: { email: adminSelfUser.email },
    update: { role: 'CUSTOMER' },
    create: {
      name: adminSelfUser.name,
      email: adminSelfUser.email,
      password: 'SamplePassword123',
      role: 'CUSTOMER',
      isActive: true,
    },
  });
  adminSelfUser.id = sUser.id;
  await prisma.wholesaleApplication.deleteMany({ where: { userId: sUser.id } });
} catch {
  // DB offline fallback
}

const testApplicationData = {
  businessName: 'Tanvir Textiles Ltd.',
  contactPerson: 'Tanvir Hossain',
  businessEmail: 'wholesale@tanvirtextiles.com',
  phone: '01711002233',
  businessAddress: 'Sector 3, Uttara, Dhaka-1230',
  businessType: 'Retailer',
  description: 'Operating clothing retail stores in Dhaka and looking for regular supplier partnership.',
  tradeLicense: 'TL-DHK-2024-8871',
  taxId: 'TIN-991823712',
  website: 'https://tanvirtextiles.com',
};

// ── Test Suite 1: Customer Application Submission ─────────────────────────
console.log('\nTest Suite 1: Customer Application Submission & Validation');

await runTest('Regular customer can submit a wholesale application', async () => {
  const result = await wholesaleService.submitWholesaleApplication(
    customerUser.id,
    customerUser.role,
    testApplicationData
  );

  assert.ok(result.id, 'Application must have an ID');
  assert.strictEqual(result.userId, customerUser.id);
  assert.strictEqual(result.businessName, testApplicationData.businessName);
  assert.strictEqual(result.status, 'PENDING');
});

await runTest('Customer receives an in-app notification upon submission', async () => {
  const { notifications } = await notificationService.getUserNotifications(customerUser.id);
  assert.ok(notifications.length > 0, 'Notifications list should not be empty');
  const submitNotif = notifications.find((n) => n.title.includes('Wholesale Application Submitted'));
  assert.ok(submitNotif, 'Should find application submission notification');
  assert.strictEqual(submitNotif.type, 'INFO');
});

await runTest('Duplicate pending application is strictly rejected', async () => {
  try {
    await wholesaleService.submitWholesaleApplication(
      customerUser.id,
      customerUser.role,
      testApplicationData
    );
    assert.fail('Should have thrown error on duplicate application');
  } catch (err) {
    assert.strictEqual(err.statusCode, 400);
    assert.ok(err.message.includes('pending'), 'Error message must mention pending application');
  }
});

await runTest('Application with missing required fields is rejected', async () => {
  try {
    await wholesaleService.submitWholesaleApplication(99, 'CUSTOMER', {
      businessName: 'Incomplete Co.',
      // missing phone, address, etc.
    });
    assert.fail('Should have failed validation');
  } catch (err) {
    assert.strictEqual(err.statusCode, 400);
  }
});

// ── Test Suite 2: Application Status & Access Rules ───────────────────────
console.log('\nTest Suite 2: Application Status & Gating');

await runTest('Applicant status reports PENDING and canAccessWholesale is false', async () => {
  const status = await wholesaleService.getWholesaleStatus(customerUser.id, customerUser.role);
  assert.strictEqual(status.status, 'PENDING');
  assert.strictEqual(status.canAccessWholesale, false);
  assert.ok(status.message.includes('under review'));
});

await runTest('Pending applicant is blocked from accessing wholesale catalogue', async () => {
  const req = { user: customerUser };
  let calledNext = false;
  let responseStatus = 200;
  let responseBody = null;

  const res = {
    status: (code) => {
      responseStatus = code;
      return {
        json: (data) => {
          responseBody = data;
        },
      };
    },
  };

  wholesaleOrAdmin(req, res, () => {
    calledNext = true;
  });

  assert.strictEqual(calledNext, false, 'Pending applicant must not reach wholesale handler');
  assert.strictEqual(responseStatus, 403, 'Pending applicant must receive 403 Forbidden');
});

// ── Test Suite 3: Admin Review & Listing ──────────────────────────────────
console.log('\nTest Suite 3: Admin Listing & Filtering');

let applicationToReview = null;

await runTest('Admin can list all applications', async () => {
  const result = await wholesaleService.getAllApplications({ status: 'ALL' });
  assert.ok(Array.isArray(result.applications), 'Applications must be returned as an array');
  assert.ok(result.applications.length > 0, 'Must have at least one application');
  assert.ok(result.pagination, 'Pagination metadata must be present');

  applicationToReview = result.applications.find((a) => a.userId === customerUser.id);
  assert.ok(applicationToReview, 'Must locate the customer application in admin list');
});

await runTest('Admin can filter applications by status PENDING', async () => {
  const result = await wholesaleService.getAllApplications({ status: 'PENDING' });
  assert.ok(result.applications.every((a) => a.status === 'PENDING'), 'All results must be PENDING');
});

await runTest('Admin can search applications by query', async () => {
  const result = await wholesaleService.getAllApplications({ search: 'Tanvir' });
  assert.ok(result.applications.length >= 1, 'Search by keyword should return matches');
});

await runTest('Admin can fetch single application details by ID', async () => {
  const app = await wholesaleService.getApplicationById(applicationToReview.id);
  assert.strictEqual(app.id, applicationToReview.id);
  assert.strictEqual(app.businessName, testApplicationData.businessName);
});

// ── Test Suite 4: Security Constraints & Edge Cases ───────────────────────
console.log('\nTest Suite 4: Security & Integrity Constraints');

await runTest('Admin self-approval is strictly blocked', async () => {
  // Simulate an application where userId matches adminUser.id
  const adminApp = await wholesaleService.submitWholesaleApplication(adminSelfUser.id, 'CUSTOMER', {
    ...testApplicationData,
    businessName: 'Admin Personal Business',
  });

  try {
    // Attempt admin approving their own application (pass admin with id adminSelfUser.id)
    await wholesaleService.approveApplication(adminApp.id, { id: adminSelfUser.id, name: 'Admin', role: 'ADMIN' });
    assert.fail('Admin should not be able to approve their own application');
  } catch (err) {
    assert.strictEqual(err.statusCode, 400);
    assert.ok(err.message.includes('own wholesale application'));
  }
});

// ── Test Suite 5: Admin Approval Workflow ─────────────────────────────────
console.log('\nTest Suite 5: Admin Approval Workflow');

await runTest('Admin can approve wholesale application and upgrade role', async () => {
  const approvalResult = await wholesaleService.approveApplication(
    applicationToReview.id,
    adminUser
  );

  assert.strictEqual(approvalResult.application.status, 'APPROVED');
  assert.strictEqual(approvalResult.user.role, 'WHOLESALE_CUSTOMER');
  assert.ok(approvalResult.application.reviewedAt, 'Approval timestamp must be recorded');
  assert.strictEqual(approvalResult.application.reviewedById, adminUser.id);
});

await runTest('Approved user receives celebratory in-app notification', async () => {
  const { notifications } = await notificationService.getUserNotifications(customerUser.id);
  const approvedNotif = notifications.find((n) => n.title.includes('Approved'));
  assert.ok(approvedNotif, 'Approved notification must be sent');
  assert.strictEqual(approvedNotif.type, 'SUCCESS');
});

await runTest('Re-approving an already approved application is blocked', async () => {
  try {
    await wholesaleService.approveApplication(applicationToReview.id, adminUser);
    assert.fail('Should not allow re-approving an already approved application');
  } catch (err) {
    assert.strictEqual(err.statusCode, 400);
    assert.ok(err.message.includes('already been approved'));
  }
});

await runTest('Approved wholesale user can now access wholesale catalogue', async () => {
  // Update customer role representation
  const approvedUser = { ...customerUser, role: 'WHOLESALE_CUSTOMER' };
  const req = { user: approvedUser };
  let calledNext = false;
  let responseStatus = 200;

  const res = {
    status: (code) => {
      responseStatus = code;
      return { json: () => {} };
    },
  };

  wholesaleOrAdmin(req, res, () => {
    calledNext = true;
  });

  assert.strictEqual(calledNext, true, 'Approved user must pass wholesale authorization');
  assert.strictEqual(responseStatus, 200);

  // Fetch wholesale catalogue
  const catalog = await getWholesaleProducts();
  assert.ok(catalog.products.length > 0, 'Approved wholesale customer can retrieve products');
  assert.ok(catalog.products[0].wholesalePrice, 'Wholesale price is present for approved customer');
});

// ── Test Suite 6: Admin Rejection & Resubmission Workflow ─────────────────
console.log('\nTest Suite 6: Rejection & Resubmission Workflow');

let rejectedApp = null;

await runTest('Customer submits application and admin rejects with reason', async () => {
  const app = await wholesaleService.submitWholesaleApplication(
    rejectTestUser.id,
    rejectTestUser.role,
    {
      ...testApplicationData,
      businessName: 'Sakib Clothing Store',
      contactPerson: 'Saadman Sakib',
    }
  );

  const rejectionReason = 'Trade license could not be verified in government registry.';
  const rejectResult = await wholesaleService.rejectApplication(
    app.id,
    adminUser,
    rejectionReason
  );

  assert.strictEqual(rejectResult.application.status, 'REJECTED');
  assert.strictEqual(rejectResult.application.rejectionReason, rejectionReason);
  assert.strictEqual(rejectResult.application.reviewedById, adminUser.id);
  assert.ok(rejectResult.application.reviewedAt);

  rejectedApp = rejectResult.application;
});

await runTest('Rejected user receives notification with rejection reason', async () => {
  const { notifications } = await notificationService.getUserNotifications(rejectTestUser.id);
  const rejectNotif = notifications.find((n) => n.title.includes('Update'));
  assert.ok(rejectNotif, 'Rejection notification must exist');
  assert.strictEqual(rejectNotif.type, 'WARNING');
  assert.ok(rejectNotif.message.includes('Trade license could not be verified'));
});

await runTest('Rejected customer status displays rejection reason', async () => {
  const status = await wholesaleService.getWholesaleStatus(rejectTestUser.id, rejectTestUser.role);
  assert.strictEqual(status.status, 'REJECTED');
  assert.strictEqual(status.canAccessWholesale, false);
  assert.ok(status.message.includes('Trade license could not be verified'));
});

await runTest('Rejected customer can resubmit an updated application', async () => {
  const updatedApp = await wholesaleService.submitWholesaleApplication(
    rejectTestUser.id,
    rejectTestUser.role,
    {
      ...testApplicationData,
      businessName: 'Sakib Clothing Store (Updated)',
      tradeLicense: 'VALID-TL-CTG-2024-9901',
    }
  );

  assert.strictEqual(updatedApp.status, 'PENDING');
  assert.strictEqual(updatedApp.rejectionReason, null);
  assert.strictEqual(updatedApp.businessName, 'Sakib Clothing Store (Updated)');
});

console.log('\n---------------------------------------------------');
console.log(`Results: ${passedTests} Passed, ${totalTests - passedTests} Failed`);
console.log('---------------------------------------------------\n');

if (totalTests - passedTests > 0) {
  process.exit(1);
}
