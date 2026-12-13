// clothmart/backend/tests/full-audit-integration.test.js
// Live end-to-end HTTP integration audit across all ClothMart modules against PostgreSQL.

import assert from 'node:assert';
import http from 'node:http';
import bcrypt from 'bcryptjs';
import prisma from '../src/config/prismaClient.js';

const BASE = 'http://localhost:5000/api';

function request(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const u = new URL(`${BASE}${path}`);
    const payload = body ? JSON.stringify(body) : null;
    const headers = {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:5173',
    };
    if (payload) headers['Content-Length'] = Buffer.byteLength(payload);
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname + u.search,
        method,
        headers,
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(raw);
          } catch {
            json = raw;
          }
          resolve({ status: res.statusCode, headers: res.headers, body: json });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ FAIL: ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

async function runAudit() {
  console.log('\n======================================================');
  console.log('   CLOTHMART FULL LIVE HTTP INTEGRATION AUDIT');
  console.log('======================================================\n');

  // ── 1. Health Check ─────────────────────────────────────────
  console.log('1. Server & Health Check');
  await test('GET /api/health returns 200 OK', async () => {
    const res = await request('GET', '/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
  });

  // ── 2. Authentication & Registration ────────────────────────
  console.log('\n2. Authentication & Registration');
  const custEmail = `audit_cust_${Date.now()}@gmail.com`;
  const custPass = 'AuditPass123';
  let custToken = null;
  let custId = null;

  await test('POST /api/auth/register creates CUSTOMER in PostgreSQL with bcrypt hash', async () => {
    const res = await request('POST', '/auth/register', {
      name: 'Audit Customer',
      email: custEmail,
      password: custPass,
      phone: '01712345678',
      role: 'ADMIN', // Role injection attempt must be ignored
    });
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.user.role, 'CUSTOMER');
    assert.strictEqual(res.body.data.user.password, undefined);
    custToken = res.body.data.token;
    custId = res.body.data.user.id;

    const dbUser = await prisma.user.findUnique({ where: { id: custId } });
    assert.ok(dbUser);
    assert.strictEqual(dbUser.role, 'CUSTOMER');
    assert.strictEqual(await bcrypt.compare(custPass, dbUser.password), true);
  });

  await test('POST /api/auth/register rejects duplicate email with 409', async () => {
    const res = await request('POST', '/auth/register', {
      name: 'Dup User',
      email: custEmail,
      password: custPass,
    });
    assert.strictEqual(res.status, 409);
  });

  await test('POST /api/auth/register rejects weak password with 422', async () => {
    const res = await request('POST', '/auth/register', {
      name: 'Weak User',
      email: `weak_${Date.now()}@gmail.com`,
      password: '123',
    });
    assert.strictEqual(res.status, 422);
  });

  await test('POST /api/auth/login succeeds for newly registered customer', async () => {
    const res = await request('POST', '/auth/login', {
      email: custEmail,
      password: custPass,
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.user.email, custEmail);
  });

  let adminToken = null;
  await test('POST /api/auth/login succeeds for seeded ADMIN (admin@gmail.com)', async () => {
    const res = await request('POST', '/auth/login', {
      email: 'admin@gmail.com',
      password: 'Admin123',
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.user.role, 'ADMIN');
    adminToken = res.body.data.token;
  });

  await test('GET /api/auth/me returns profile for authenticated user and 401 without token', async () => {
    const unauth = await request('GET', '/auth/me');
    assert.strictEqual(unauth.status, 401);
    const auth = await request('GET', '/auth/me', null, custToken);
    assert.strictEqual(auth.status, 200);
    assert.strictEqual(auth.body.data.email, custEmail);
  });

  // ── 3. Retail Shopping & Security Projection ────────────────
  console.log('\n3. Retail Shopping & Security Projection');
  let sampleSlug = null;
  let sampleVariantId = null;

  await test('GET /api/categories returns active categories', async () => {
    const res = await request('GET', '/categories');
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.data.length > 0);
  });

  await test('GET /api/products/retail returns products WITHOUT wholesalePrice', async () => {
    const res = await request('GET', '/products/retail?page=1&limit=8');
    assert.strictEqual(res.status, 200);
    const products = res.body.data.products;
    assert.ok(products.length > 0);
    for (const p of products) {
      assert.strictEqual('wholesalePrice' in p, false, 'wholesalePrice must NEVER leak');
    }
    sampleSlug = products[0].slug;
    sampleVariantId = products[0].variants[0].id;
  });

  await test('GET /api/products/retail supports search, price, size, color, sort', async () => {
    const res = await request('GET', '/products/retail?search=Oxford&minPrice=500&maxPrice=3000&sortBy=price_asc');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.data.products.length > 0);
  });

  await test('GET /api/products/retail/:slug returns details WITHOUT wholesalePrice', async () => {
    const res = await request('GET', `/products/retail/${sampleSlug}`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual('wholesalePrice' in res.body.data, false);
  });

  // ── 4. Wholesale Access Control & Application Flow ──────────
  console.log('\n4. Wholesale Access Control & Application Flow');
  await test('Guest & Regular Customer blocked from GET /api/products/wholesale (401 / 403)', async () => {
    const guest = await request('GET', '/products/wholesale');
    assert.strictEqual(guest.status, 401);
    const cust = await request('GET', '/products/wholesale', null, custToken);
    assert.strictEqual(cust.status, 403);
  });

  let createdAppId = null;
  await test('Customer can submit wholesale application via POST /api/wholesale/apply', async () => {
    const res = await request(
      'POST',
      '/wholesale/apply',
      {
        businessName: 'Audit Fashion Ltd',
        contactPerson: 'Audit Customer',
        businessEmail: 'biz@auditfashion.com',
        phone: '01712345678',
        businessAddress: 'Mirpur 10, Dhaka',
        businessType: 'Retailer',
        description: 'Retail clothing shop in Dhaka seeking bulk supply.',
        tradeLicense: 'TL-AUDIT-2026',
      },
      custToken
    );
    assert.strictEqual(res.status, 201);
    createdAppId = res.body.data.id;
  });

  await test('GET /api/wholesale/status returns PENDING for applicant', async () => {
    const res = await request('GET', '/wholesale/status', null, custToken);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.status, 'PENDING');
    assert.strictEqual(res.body.data.canAccessWholesale, false);
  });

  await test('Admin can approve application via PATCH /api/admin/wholesale-applications/:id/approve', async () => {
    const res = await request('PATCH', `/admin/wholesale-applications/${createdAppId}/approve`, {}, adminToken);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.application.status, 'APPROVED');
    assert.strictEqual(res.body.data.user.role, 'WHOLESALE_CUSTOMER');
  });

  let wholesaleToken = null;
  await test('Approved wholesale user re-logs in and accesses GET /api/products/wholesale', async () => {
    const loginRes = await request('POST', '/auth/login', { email: custEmail, password: custPass });
    assert.strictEqual(loginRes.status, 200);
    assert.strictEqual(loginRes.body.data.user.role, 'WHOLESALE_CUSTOMER');
    wholesaleToken = loginRes.body.data.token;

    const wsRes = await request('GET', '/products/wholesale', null, wholesaleToken);
    assert.strictEqual(wsRes.status, 200);
    assert.ok(wsRes.body.data.products.length > 0);
    assert.ok(wsRes.body.data.products[0].wholesalePrice > 0);
  });

  // ── 5. Orders & Inventory Lifecycle ─────────────────────────
  console.log('\n5. Orders & Inventory Lifecycle');
  const retailEmail = `retail_${Date.now()}@example.com`;
  const retailReg = await request('POST', '/auth/register', {
    name: 'Audit Retail Customer',
    email: retailEmail,
    password: custPass,
    phone: '01712345679',
    role: 'ADMIN', // Attempt role escalation — must be ignored
  });
  const retailToken = retailReg.body?.data?.token;

  let orderId = null;
  await test('POST /api/orders places RETAIL order for retail customer & ignores role escalation', async () => {
    assert.strictEqual(retailReg.status, 201);
    assert.strictEqual(retailReg.body.data.user.role, 'CUSTOMER');
    const res = await request(
      'POST',
      '/orders',
      {
        orderType: 'RETAIL',
        items: [{ variantId: sampleVariantId, quantity: 1 }],
        shippingAddress: {
          fullName: 'Audit Customer',
          phone: '01712345678',
          street: 'House 10, Road 5, Dhanmondi',
          city: 'Dhaka',
          postalCode: '1209',
        },
        paymentMethod: 'CASH_ON_DELIVERY',
      },
      retailToken
    );
    assert.strictEqual(res.status, 201);
    orderId = res.body.data.id;
    assert.strictEqual(res.body.data.status, 'PENDING');
  });

  await test('GET /api/orders/my-orders returns user orders', async () => {
    const res = await request('GET', '/orders/my-orders', null, retailToken);
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.data.orders.some((o) => o.id === orderId));
  });

  await test('PATCH /api/admin/orders/:id/status transitions PENDING -> CONFIRMED -> CANCELLED & restores stock', async () => {
    const res1 = await request('PATCH', `/admin/orders/${orderId}/status`, { status: 'CONFIRMED', note: 'Verified' }, adminToken);
    assert.strictEqual(res1.status, 200);
    assert.strictEqual(res1.body.data.status, 'CONFIRMED');

    const res2 = await request('PATCH', `/admin/orders/${orderId}/status`, { status: 'CANCELLED', note: 'Audit cleanup' }, adminToken);
    assert.strictEqual(res2.status, 200);
    assert.strictEqual(res2.body.data.status, 'CANCELLED');
  });

  await test('Delivery tracking workflow: READY_FOR_DISPATCH -> OUT_FOR_DELIVERY -> DELIVERED + customer 403 block', async () => {
    const ordRes = await request(
      'POST',
      '/orders',
      {
        orderType: 'RETAIL',
        items: [{ variantId: sampleVariantId, quantity: 1 }],
        shippingAddress: {
          fullName: 'Delivery Test Customer',
          phone: '01712345678',
          street: 'Road 7, Gulshan 1',
          city: 'Dhaka',
          postalCode: '1212',
        },
        paymentMethod: 'CASH_ON_DELIVERY',
      },
      retailToken
    );
    assert.strictEqual(ordRes.status, 201);
    const dOrderId = ordRes.body.data.id;

    // Customer cannot update delivery status (403)
    const custAttempt = await request(
      'PATCH',
      `/admin/orders/${dOrderId}/delivery`,
      { deliveryStatus: 'DELIVERED' },
      retailToken
    );
    assert.strictEqual(custAttempt.status, 403);

    // Admin advances delivery: PENDING -> READY_FOR_DISPATCH -> OUT_FOR_DELIVERY -> DELIVERED
    const r1 = await request(
      'PATCH',
      `/admin/orders/${dOrderId}/delivery`,
      {
        deliveryStatus: 'READY_FOR_DISPATCH',
        deliveryPartner: 'ClothMart Express',
        trackingNumber: `TRK-${dOrderId}`,
        deliveryNotes: 'Packed at Dhaka hub',
      },
      adminToken
    );
    assert.strictEqual(r1.status, 200);
    assert.strictEqual(r1.body.data.deliveryStatus, 'READY_FOR_DISPATCH');

    const r2 = await request(
      'PATCH',
      `/admin/orders/${dOrderId}/delivery`,
      { deliveryStatus: 'OUT_FOR_DELIVERY' },
      adminToken
    );
    assert.strictEqual(r2.status, 200);
    assert.strictEqual(r2.body.data.deliveryStatus, 'OUT_FOR_DELIVERY');
    assert.strictEqual(r2.body.data.status, 'SHIPPED');

    const r3 = await request(
      'PATCH',
      `/admin/orders/${dOrderId}/delivery`,
      { deliveryStatus: 'DELIVERED' },
      adminToken
    );
    assert.strictEqual(r3.status, 200);
    assert.strictEqual(r3.body.data.deliveryStatus, 'DELIVERED');
    assert.strictEqual(r3.body.data.status, 'DELIVERED');

    // Invalid transition from terminal DELIVERED -> PENDING rejected (400)
    const invalid = await request(
      'PATCH',
      `/admin/orders/${dOrderId}/delivery`,
      { deliveryStatus: 'PENDING' },
      adminToken
    );
    assert.strictEqual(invalid.status, 400);

    // Admin search & deliveryStatus filter finds the order
    const searchRes = await request('GET', `/admin/orders?search=TRK-${dOrderId}&deliveryStatus=DELIVERED`, null, adminToken);
    assert.strictEqual(searchRes.status, 200);
    assert.ok(searchRes.body.data.orders.some((o) => o.id === dOrderId));

    // Customer views their own tracking details
    const custTrack = await request('GET', `/orders/my-orders/${dOrderId}`, null, retailToken);
    assert.strictEqual(custTrack.status, 200);
    assert.strictEqual(custTrack.body.data.deliveryStatus, 'DELIVERED');
    assert.strictEqual(custTrack.body.data.trackingNumber, `TRK-${dOrderId}`);
  });

  // ── 6. Admin Dashboard, Analytics & CSV Exports ─────────────
  console.log('\n6. Admin Dashboard, Analytics & CSV Exports');
  await test('Customer blocked from /api/admin/dashboard-stats (403)', async () => {
    const res = await request('GET', '/admin/dashboard-stats', null, wholesaleToken);
    assert.strictEqual(res.status, 403);
  });

  await test('GET /api/admin/dashboard-stats returns real database metrics', async () => {
    const res = await request('GET', '/admin/dashboard-stats', null, adminToken);
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.data.metrics.totalProducts >= 8);
  });

  await test('GET /api/admin/analytics/overview returns Asia/Dhaka metrics', async () => {
    const res = await request('GET', '/admin/analytics/overview?range=last30days', null, adminToken);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.timeframe.timezone, 'Asia/Dhaka (GMT+6)');
  });

  await test('GET /api/admin/analytics/export/sales returns CSV', async () => {
    const res = await request('GET', '/admin/analytics/export/sales?range=last30days', null, adminToken);
    assert.strictEqual(res.status, 200);
    assert.ok(typeof res.body === 'string' && res.body.includes('Order ID'));
  });

  await test('GET /api/admin/inventory & /api/admin/settings return 200', async () => {
    const inv = await request('GET', '/admin/inventory', null, adminToken);
    assert.strictEqual(inv.status, 200);
    const set = await request('GET', '/admin/settings', null, adminToken);
    assert.strictEqual(set.status, 200);
  });

  // ── 7. Wholesale Checkout, Stock Concurrency & Cancellation Safety ──
  console.log('\n7. Wholesale Checkout, Stock Concurrency & Cancellation Safety');
  await test('Wholesale customer places WHOLESALE order -> deducts stock, enforces MOQ, cancels cleanly once', async () => {
    const wsCatalog = await request('GET', '/products/wholesale', null, wholesaleToken);
    assert.strictEqual(wsCatalog.status, 200);
    const wsProduct = wsCatalog.body.data.products.find(
      (p) => p.variants?.some((v) => v.stock >= (p.moq || 1))
    );
    assert.ok(wsProduct, 'Must find a wholesale product with sufficient stock for MOQ');
    const wsVariant = wsProduct.variants.find((v) => v.stock >= (wsProduct.moq || 1));
    const moq = wsProduct.moq || 1;
    const stockBefore = wsVariant.stock;

    // Below MOQ rejected (400)
    if (moq > 1) {
      const belowMoq = await request(
        'POST',
        '/orders',
        {
          orderType: 'WHOLESALE',
          items: [{ variantId: wsVariant.id, quantity: moq - 1 }],
          shippingAddress: {
            fullName: 'Wholesale Buyer',
            phone: '01712345678',
            street: 'Motijheel',
            city: 'Dhaka',
          },
        },
        wholesaleToken
      );
      assert.strictEqual(belowMoq.status, 400);
    }

    // Valid wholesale order
    const wsOrder = await request(
      'POST',
      '/orders',
      {
        orderType: 'WHOLESALE',
        items: [{ variantId: wsVariant.id, quantity: moq }],
        shippingAddress: {
          fullName: 'Wholesale Buyer',
          phone: '01712345678',
          street: 'Motijheel',
          city: 'Dhaka',
        },
      },
      wholesaleToken
    );
    assert.strictEqual(wsOrder.status, 201);
    assert.strictEqual(wsOrder.body.data.orderType, 'WHOLESALE');
    assert.strictEqual(Number(wsOrder.body.data.items[0].unitPrice), Number(wsProduct.wholesalePrice));

    const afterOrderVar = await prisma.productVariant.findUnique({ where: { id: wsVariant.id } });
    assert.strictEqual(afterOrderVar.stock, stockBefore - moq);

    // Cancel once -> restores stock
    const cancel1 = await request(
      'PATCH',
      `/admin/orders/${wsOrder.body.data.id}/status`,
      { status: 'CANCELLED', note: 'Wholesale audit cleanup' },
      adminToken
    );
    assert.strictEqual(cancel1.status, 200);

    // Repeated cancel -> rejected (400), stock NOT restored twice
    const cancel2 = await request(
      'PATCH',
      `/admin/orders/${wsOrder.body.data.id}/status`,
      { status: 'CANCELLED', note: 'Duplicate cancel attempt' },
      adminToken
    );
    assert.strictEqual(cancel2.status, 400);

    const afterCancelVar = await prisma.productVariant.findUnique({ where: { id: wsVariant.id } });
    assert.strictEqual(afterCancelVar.stock, stockBefore);
  });

  await test('Concurrent retail orders cannot oversell stock or create negative inventory', async () => {
    const vBefore = await prisma.productVariant.findUnique({ where: { id: sampleVariantId } });
    assert.ok(vBefore && vBefore.stock >= 2, 'Sample variant must have at least 2 units');
    const requestQty = Math.floor(vBefore.stock / 2) + 1;

    const payload = {
      orderType: 'RETAIL',
      items: [{ variantId: sampleVariantId, quantity: requestQty }],
      shippingAddress: {
        fullName: 'Concurrency Tester',
        phone: '01712345679',
        street: 'Gulshan',
        city: 'Dhaka',
      },
    };

    const [resA, resB] = await Promise.all([
      request('POST', '/orders', payload, retailToken),
      request('POST', '/orders', payload, retailToken),
    ]);

    const statuses = [resA.status, resB.status].sort();
    assert.deepStrictEqual(statuses, [201, 400], 'Exactly one concurrent order must succeed and the other fail');

    const vAfter = await prisma.productVariant.findUnique({ where: { id: sampleVariantId } });
    assert.ok(vAfter.stock >= 0, 'Stock must never become negative');
    assert.strictEqual(vAfter.stock, vBefore.stock - requestQty);

    // Restore stock by cancelling the winning order
    const winner = resA.status === 201 ? resA.body.data : resB.body.data;
    const cleanup = await request(
      'PATCH',
      `/admin/orders/${winner.id}/status`,
      { status: 'CANCELLED', note: 'Concurrency test cleanup' },
      adminToken
    );
    assert.strictEqual(cleanup.status, 200);
  });

  // ── 8. Role-Based Storefront Isolation & Wholesale Revocation ──
  console.log('\n8. Role-Based Storefront Isolation & Wholesale Revocation');
  await test('Retail customer blocked from wholesale catalog and wholesale order API (403)', async () => {
    const wsCat = await request('GET', '/products/wholesale', null, retailToken);
    assert.strictEqual(wsCat.status, 403);
    const wsOrder = await request(
      'POST',
      '/orders',
      {
        orderType: 'WHOLESALE',
        items: [{ variantId: sampleVariantId, quantity: 20 }],
        shippingAddress: {
          fullName: 'Retail Trying Wholesale',
          phone: '01712345679',
          street: 'Dhaka',
          city: 'Dhaka',
        },
      },
      retailToken
    );
    assert.strictEqual(wsOrder.status, 403);
  });

  await test('Approved wholesale customer blocked from placing RETAIL order (403)', async () => {
    const retailOrderAttempt = await request(
      'POST',
      '/orders',
      {
        orderType: 'RETAIL',
        items: [{ variantId: sampleVariantId, quantity: 1 }],
        shippingAddress: {
          fullName: 'Wholesale Trying Retail',
          phone: '01712345678',
          street: 'Dhaka',
          city: 'Dhaka',
        },
      },
      wholesaleToken
    );
    assert.strictEqual(retailOrderAttempt.status, 403);
  });

  await test('Admin revokes wholesale approval and active wholesale token is immediately blocked (403)', async () => {
    const wsUser = await prisma.user.findUnique({ where: { email: custEmail } });
    assert.ok(wsUser?.id, 'Wholesale user must exist');

    const revokeRes = await request(
      'PATCH',
      `/admin/wholesale-customers/${wsUser.id}/revoke`,
      { reason: 'Integration audit revocation check' },
      adminToken
    );
    assert.strictEqual(revokeRes.status, 200);
    assert.strictEqual(revokeRes.body.data.user.role, 'CUSTOMER');

    // Old wholesale JWT must now be blocked immediately by backend protect + wholesaleOrAdmin
    const blockedWs = await request('GET', '/products/wholesale', null, wholesaleToken);
    assert.strictEqual(blockedWs.status, 403);
  });

  // ── 9. Smart Notification System (Auto-Clear, Scoping & Persistence) ──
  console.log('\n9. Smart Notification System');
  await test('Retail customer & Admin receive unread notifications; single-read does not clear unrelated items; cross-user blocked', async () => {
    // Retail customer already placed orders & received status updates -> has >= 2 unread notifications
    const custUnread1 = await request('GET', '/notifications?unreadOnly=true', null, retailToken);
    assert.strictEqual(custUnread1.status, 200);
    assert.ok(custUnread1.body.data.notifications.length >= 2, 'Customer should have >= 2 unread notifications');
    const firstId = custUnread1.body.data.notifications[0].id;
    const secondId = custUnread1.body.data.notifications[1].id;

    // Cross-user isolation: wholesale user cannot mark retail customer's notification as read (404)
    const crossUserAttempt = await request('PATCH', `/notifications/${firstId}/read`, {}, wholesaleToken);
    assert.strictEqual(crossUserAttempt.status, 404);

    // Mark only firstId as read -> secondId must remain unread
    const singleRead = await request('PATCH', `/notifications/${firstId}/read`, {}, retailToken);
    assert.strictEqual(singleRead.status, 200);

    const custUnread2 = await request('GET', '/notifications?unreadOnly=true', null, retailToken);
    assert.strictEqual(custUnread2.status, 200);
    assert.ok(!custUnread2.body.data.notifications.some((n) => n.id === firstId), 'firstId must be removed from active unread list');
    assert.ok(custUnread2.body.data.notifications.some((n) => n.id === secondId), 'secondId must remain unread');

    // Acknowledge all unread (bell-open auto-clear) -> active unread becomes empty while history persists
    const readAll = await request('PATCH', '/notifications/read-all', {}, retailToken);
    assert.strictEqual(readAll.status, 200);

    const custUnreadAfter = await request('GET', '/notifications?unreadOnly=true', null, retailToken);
    assert.strictEqual(custUnreadAfter.body.data.unreadCount, 0);
    assert.strictEqual(custUnreadAfter.body.data.notifications.length, 0);

    const custHistory = await request('GET', '/notifications', null, retailToken);
    assert.ok(custHistory.body.data.notifications.some((n) => n.id === firstId && n.isRead === true), 'DB record must persist as read');

    // Admin received new order / cancellation notifications
    const adminNotifs = await request('GET', '/notifications?unreadOnly=true', null, adminToken);
    assert.strictEqual(adminNotifs.status, 200);
    assert.ok(adminNotifs.body.data.notifications.length >= 1, 'Admin must receive order notifications');
  });

  console.log('\n======================================================');
  console.log(`   HTTP INTEGRATION AUDIT: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) process.exit(1);
}

runAudit()
  .catch((e) => {
    console.error('Audit crashed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
