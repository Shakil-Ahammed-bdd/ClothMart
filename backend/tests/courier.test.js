// backend/tests/courier.test.js
// Comprehensive automated tests for Steadfast & Pathao courier integration,
// Express routes, authorization, webhooks, and PostgreSQL persistence.

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import 'dotenv/config';

import app from '../src/app.js';
import prisma from '../src/config/prismaClient.js';
import {
  encryptSecret,
  decryptSecret,
  maskSecret,
  normalizeBdPhone,
} from '../src/services/courier/courierInterface.js';
import { SteadfastProvider } from '../src/services/courier/steadfast.provider.js';
import { PathaoProvider } from '../src/services/courier/pathao.provider.js';

let mockCourierServer;
let mockCourierUrl;
let apiServer;
let apiBaseUrl;

// State for mock courier server
let mockState = {
  steadfastStatus: 'in_review',
  pathaoStatus: 'Pending',
  failNextBooking: false,
};

function startMockCourierServer() {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString('utf8');
      const body = raw ? JSON.parse(raw) : {};
      res.setHeader('Content-Type', 'application/json');

      // Steadfast endpoints
      if (req.url === '/steadfast/get_balance' && req.method === 'GET') {
        if (req.headers['api-key'] !== 'sf_key_123' || req.headers['secret-key'] !== 'sf_sec_456') {
          res.statusCode = 401;
          return res.end(JSON.stringify({ status: 401, message: 'Invalid Steadfast credentials' }));
        }
        return res.end(JSON.stringify({ status: 200, current_balance: 5200 }));
      }

      if (req.url === '/steadfast/create_order' && req.method === 'POST') {
        if (mockState.failNextBooking) {
          mockState.failNextBooking = false;
          res.statusCode = 400;
          return res.end(JSON.stringify({ status: 400, message: 'Simulated Steadfast validation error' }));
        }
        return res.end(
          JSON.stringify({
            status: 200,
            message: 'Consignment has been created successfully.',
            consignment: {
              consignment_id: 987654,
              invoice: body.invoice,
              tracking_code: 'SF-TRK-987654',
              recipient_name: body.recipient_name,
              recipient_phone: body.recipient_phone,
              recipient_address: body.recipient_address,
              cod_amount: body.cod_amount,
              status: 'in_review',
            },
          })
        );
      }

      if (req.url.startsWith('/steadfast/status_by_cid/') && req.method === 'GET') {
        return res.end(JSON.stringify({ status: 200, delivery_status: mockState.steadfastStatus }));
      }

      // Pathao endpoints
      if (req.url === '/pathao/aladdin/api/v1/issue-token' && req.method === 'POST') {
        if (body.client_id !== 'pt_cid' || body.client_secret !== 'pt_csec') {
          res.statusCode = 401;
          return res.end(JSON.stringify({ message: 'Invalid client credentials' }));
        }
        return res.end(
          JSON.stringify({
            token_type: 'Bearer',
            expires_in: 3600,
            access_token: 'mock_pathao_access_token',
          })
        );
      }

      if (req.url === '/pathao/aladdin/api/v1/stores' && req.method === 'GET') {
        return res.end(
          JSON.stringify({
            data: { data: [{ store_id: 101, store_name: 'ClothMart Dhaka Hub', store_address: 'Mirpur, Dhaka' }] },
          })
        );
      }

      if (req.url === '/pathao/aladdin/api/v1/orders' && req.method === 'POST') {
        if (req.headers.authorization !== 'Bearer mock_pathao_access_token') {
          res.statusCode = 401;
          return res.end(JSON.stringify({ message: 'Unauthorized' }));
        }
        return res.end(
          JSON.stringify({
            message: 'Order Created Successfully',
            type: 'success',
            code: 200,
            data: {
              consignment_id: 'PT-CON-778899',
              merchant_order_id: body.merchant_order_id,
              order_status: 'Pending',
              delivery_fee: 80,
            },
          })
        );
      }

      if (req.url.startsWith('/pathao/aladdin/api/v1/orders/') && req.method === 'GET') {
        return res.end(
          JSON.stringify({
            data: { consignment_id: 'PT-CON-778899', order_status: mockState.pathaoStatus },
          })
        );
      }

      res.statusCode = 404;
      res.end(JSON.stringify({ message: 'Not found' }));
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function startAppServer() {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });
}

const createdIds = {
  users: [],
  orders: [],
  categories: [],
  products: [],
  variants: [],
};
let previousCourierConfigs = [];

test.before(async () => {
  const mock = await startMockCourierServer();
  mockCourierServer = mock.server;
  mockCourierUrl = mock.url;

  process.env.STEADFAST_SANDBOX_BASE_URL = `${mockCourierUrl}/steadfast`;
  process.env.PATHAO_SANDBOX_BASE_URL = `${mockCourierUrl}/pathao`;

  const srv = await startAppServer();
  apiServer = srv.server;
  apiBaseUrl = srv.url;

  previousCourierConfigs = await prisma.courierConfig.findMany();
});

test.after(async () => {
  // Cleanup test records in reverse dependency order
  if (createdIds.orders.length) {
    await prisma.order.deleteMany({ where: { id: { in: createdIds.orders } } });
  }
  if (createdIds.variants.length) {
    await prisma.productVariant.deleteMany({ where: { id: { in: createdIds.variants } } });
  }
  if (createdIds.products.length) {
    await prisma.product.deleteMany({ where: { id: { in: createdIds.products } } });
  }
  if (createdIds.categories.length) {
    await prisma.category.deleteMany({ where: { id: { in: createdIds.categories } } });
  }
  if (createdIds.users.length) {
    await prisma.user.deleteMany({ where: { id: { in: createdIds.users } } });
  }
  await prisma.courierWebhookEvent.deleteMany({
    where: { consignmentId: { in: ['987654', 'PT-CON-778899'] } },
  });
  await prisma.courierConfig.deleteMany({});
  for (const cfg of previousCourierConfigs) {
    await prisma.courierConfig.create({
      data: {
        provider: cfg.provider,
        isEnabled: cfg.isEnabled,
        environment: cfg.environment,
        credentials: cfg.credentials,
        defaultPickupStoreId: cfg.defaultPickupStoreId,
        lastTestedAt: cfg.lastTestedAt,
        lastTestStatus: cfg.lastTestStatus,
        lastTestMessage: cfg.lastTestMessage,
        updatedById: cfg.updatedById,
      },
    });
  }

  mockCourierServer?.close();
  apiServer?.close();
  await prisma.$disconnect();
});

test('1. Credential encryption, masking, and BD phone normalization', () => {
  const secret = 'super-secret-api-key-9876';
  const enc = encryptSecret(secret);
  assert.ok(enc.startsWith('enc:v1:'));
  assert.equal(decryptSecret(enc), secret);
  assert.ok(maskSecret(secret).endsWith('9876'));
  assert.ok(!maskSecret(secret).includes('super-secret'));

  assert.equal(normalizeBdPhone('+8801712345678'), '01712345678');
  assert.equal(normalizeBdPhone('8801812345678'), '01812345678');
  assert.equal(normalizeBdPhone('01912345678'), '01912345678');
  assert.throws(() => normalizeBdPhone('12345'), /Invalid Bangladeshi recipient phone/);
});

test('2. Steadfast & Pathao provider unit tests (auth, status normalization, webhooks)', async () => {
  const sf = new SteadfastProvider({
    environment: 'SANDBOX',
    credentials: { apiKey: 'sf_key_123', secretKey: 'sf_sec_456', webhookToken: 'sf_wh_tok' },
  });
  const sfConn = await sf.testConnection();
  assert.equal(sfConn.ok, true);
  assert.equal(sfConn.balance, 5200);

  assert.equal(sf.normalizeStatus('in_review'), 'BOOKED');
  assert.equal(sf.normalizeStatus('delivered'), 'DELIVERED');
  assert.equal(sf.normalizeStatus('cancelled'), 'CANCELLED');

  const sfBadWh = sf.verifyWebhook({ headers: { authorization: 'Bearer wrong' }, body: {} });
  assert.equal(sfBadWh.valid, false);
  const sfGoodWh = sf.verifyWebhook({
    headers: { authorization: 'Bearer sf_wh_tok' },
    body: { consignment_id: 987654, status: 'Delivered', invoice: 'CM-RETAIL-1' },
  });
  assert.equal(sfGoodWh.valid, true);
  assert.equal(sfGoodWh.normalizedStatus, 'DELIVERED');

  const pt = new PathaoProvider({
    environment: 'SANDBOX',
    credentials: {
      clientId: 'pt_cid',
      clientSecret: 'pt_csec',
      username: 'merchant@clothmart.test',
      password: 'pw',
      storeId: '101',
      webhookSecret: 'pt_wh_sec',
    },
  });
  const ptConn = await pt.testConnection();
  assert.equal(ptConn.ok, true);
  assert.equal(ptConn.storesCount, 1);
  assert.equal(pt.normalizeStatus('Assigned_for_Delivery'), 'OUT_FOR_DELIVERY');

  const ptHandshake = pt.verifyWebhook({
    headers: { 'x-pathao-signature': 'pt_wh_sec' },
    body: { event: 'webhook_integration' },
  });
  assert.equal(ptHandshake.valid, true);
  assert.equal(ptHandshake.isHandshake, true);
  assert.equal(ptHandshake.responseHeaders['X-Pathao-Merchant-Webhook-Integration-Secret'], 'pt_wh_sec');
});

test('3. End-to-end Admin & Customer Courier Flow (Retail + Wholesale, DB, Auth, Webhooks)', async () => {
  const pwHash = await bcrypt.hash('Test@1234', 10);
  const ts = Date.now();

  const adminUser = await prisma.user.create({
    data: { name: 'Courier Test Admin', email: `cadmin_${ts}@test.local`, password: pwHash, role: 'ADMIN' },
  });
  const retailUser = await prisma.user.create({
    data: { name: 'Retail Buyer', email: `cretail_${ts}@test.local`, password: pwHash, role: 'CUSTOMER', phone: '01711112222' },
  });
  const wholesaleUser = await prisma.user.create({
    data: {
      name: 'Wholesale Buyer',
      email: `cwhole_${ts}@test.local`,
      password: pwHash,
      role: 'WHOLESALE_CUSTOMER',
      phone: '01811112222',
    },
  });
  createdIds.users.push(adminUser.id, retailUser.id, wholesaleUser.id);

  const cat = await prisma.category.create({
    data: { name: `CourierCat_${ts}`, slug: `couriercat-${ts}` },
  });
  createdIds.categories.push(cat.id);

  const prod = await prisma.product.create({
    data: {
      name: 'Test Panjabi',
      slug: `test-panjabi-${ts}`,
      categoryId: cat.id,
      retailPrice: 1500,
      wholesalePrice: 900,
    },
  });
  createdIds.products.push(prod.id);

  const variant = await prisma.productVariant.create({
    data: { productId: prod.id, sku: `SKU-CT-${ts}`, size: 'L', color: 'White', stock: 50 },
  });
  createdIds.variants.push(variant.id);

  const retailOrder = await prisma.order.create({
    data: {
      userId: retailUser.id,
      orderType: 'RETAIL',
      status: 'CONFIRMED',
      deliveryStatus: 'CONFIRMED',
      totalAmount: 1560,
      paymentMethod: 'CASH_ON_DELIVERY',
      shippingAddress: {
        name: 'Retail Buyer',
        phone: '01711112222',
        street: 'House 10, Road 4, Dhanmondi',
        city: 'Dhaka',
      },
      items: {
        create: {
          productId: prod.id,
          variantId: variant.id,
          quantity: 1,
          unitPrice: 1500,
          subtotal: 1500,
          productName: prod.name,
          variantSize: 'L',
          variantColor: 'White',
        },
      },
    },
  });

  const wholesaleOrder = await prisma.order.create({
    data: {
      userId: wholesaleUser.id,
      orderType: 'WHOLESALE',
      status: 'CONFIRMED',
      deliveryStatus: 'CONFIRMED',
      totalAmount: 18000,
      paymentMethod: 'CASH_ON_DELIVERY',
      shippingAddress: {
        name: 'Wholesale Buyer',
        phone: '01811112222',
        street: 'Plot 22, Tejgaon Industrial Area',
        city: 'Dhaka',
      },
      items: {
        create: {
          productId: prod.id,
          variantId: variant.id,
          quantity: 20,
          unitPrice: 900,
          subtotal: 18000,
          productName: prod.name,
          variantSize: 'L',
          variantColor: 'White',
        },
      },
    },
  });

  const badPhoneOrder = await prisma.order.create({
    data: {
      userId: retailUser.id,
      orderType: 'RETAIL',
      status: 'CONFIRMED',
      deliveryStatus: 'CONFIRMED',
      totalAmount: 1500,
      paymentMethod: 'CASH_ON_DELIVERY',
      shippingAddress: { name: 'Bad Phone', phone: '999', street: 'House 10, Dhanmondi, Dhaka' },
    },
  });
  createdIds.orders.push(retailOrder.id, wholesaleOrder.id, badPhoneOrder.id);

  const adminToken = signToken(adminUser);
  const retailToken = signToken(retailUser);
  const wholesaleToken = signToken(wholesaleUser);

  // Customer cannot access admin courier settings
  const unauthSettings = await fetch(`${apiBaseUrl}/api/admin/courier/settings`, {
    headers: { Authorization: `Bearer ${retailToken}` },
  });
  assert.equal(unauthSettings.status, 403);

  // Save Steadfast & Pathao settings via Admin API and verify secrets are masked
  const saveSf = await fetch(`${apiBaseUrl}/api/admin/courier/settings/STEADFAST`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      isEnabled: true,
      environment: 'SANDBOX',
      credentials: { apiKey: 'sf_key_123', secretKey: 'sf_sec_456', webhookToken: 'sf_wh_tok' },
    }),
  });
  assert.equal(saveSf.status, 200);
  const sfBody = await saveSf.json();
  assert.equal(sfBody.data.configuredFields.apiKey, true);
  assert.ok(!JSON.stringify(sfBody).includes('sf_sec_456'));

  const savePt = await fetch(`${apiBaseUrl}/api/admin/courier/settings/PATHAO`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      isEnabled: true,
      environment: 'SANDBOX',
      defaultPickupStoreId: '101',
      credentials: {
        clientId: 'pt_cid',
        clientSecret: 'pt_csec',
        username: 'merchant@clothmart.test',
        password: 'pw',
        storeId: '101',
        webhookSecret: 'pt_wh_sec',
      },
    }),
  });
  assert.equal(savePt.status, 200);

  // Test connection endpoints
  const testSf = await fetch(`${apiBaseUrl}/api/admin/courier/settings/STEADFAST/test`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(testSf.status, 200);

  const testPt = await fetch(`${apiBaseUrl}/api/admin/courier/settings/PATHAO/test`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(testPt.status, 200);

  // Invalid phone rejected
  const invalidRes = await fetch(`${apiBaseUrl}/api/admin/orders/${badPhoneOrder.id}/shipments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ provider: 'STEADFAST' }),
  });
  assert.equal(invalidRes.status, 400);

  // Provider API error recorded safely
  mockState.failNextBooking = true;
  const errRes = await fetch(`${apiBaseUrl}/api/admin/orders/${retailOrder.id}/shipments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ provider: 'STEADFAST' }),
  });
  assert.equal(errRes.status, 502);

  // Book Retail Order via Steadfast
  const bookRetail = await fetch(`${apiBaseUrl}/api/admin/orders/${retailOrder.id}/shipments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ provider: 'STEADFAST', parcelWeight: 0.5 }),
  });
  assert.equal(bookRetail.status, 201);
  const bookRetailJson = await bookRetail.json();
  assert.equal(bookRetailJson.data.consignmentId, '987654');
  assert.equal(Number(bookRetailJson.data.codAmount), 1560);
  assert.equal(bookRetailJson.data.status, 'BOOKED');

  // Verify inventory was NOT deducted again and order was NOT marked DELIVERED
  const vAfter = await prisma.productVariant.findUnique({ where: { id: variant.id } });
  assert.equal(vAfter.stock, 50);
  const oAfter = await prisma.order.findUnique({ where: { id: retailOrder.id } });
  assert.notEqual(oAfter.status, 'DELIVERED');

  // Duplicate booking prevented (409)
  const dupRes = await fetch(`${apiBaseUrl}/api/admin/orders/${retailOrder.id}/shipments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ provider: 'STEADFAST' }),
  });
  assert.equal(dupRes.status, 409);

  // Book Wholesale Order via Pathao
  const bookWholesale = await fetch(`${apiBaseUrl}/api/admin/orders/${wholesaleOrder.id}/shipments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ provider: 'PATHAO', parcelWeight: 5 }),
  });
  assert.equal(bookWholesale.status, 201);
  const bookWhJson = await bookWholesale.json();
  assert.equal(bookWhJson.data.consignmentId, 'PT-CON-778899');
  assert.equal(Number(bookWhJson.data.deliveryFee), 80);

  // Manual status sync
  mockState.steadfastStatus = 'in_transit';
  const syncRes = await fetch(`${apiBaseUrl}/api/admin/shipments/${bookRetailJson.data.id}/sync`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(syncRes.status, 200);
  const syncJson = await syncRes.json();
  assert.equal(syncJson.data.status, 'IN_TRANSIT');

  // Webhook invalid signature rejected
  const badWh = await fetch(`${apiBaseUrl}/api/courier/webhooks/steadfast`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer bad' },
    body: JSON.stringify({ consignment_id: 987654, status: 'Delivered' }),
  });
  assert.equal(badWh.status, 401);

  // Webhook valid update + duplicate prevention
  const whPayload = JSON.stringify({
    notification_type: 'delivery_status',
    consignment_id: 987654,
    status: 'Delivered',
    delivery_charge: 65,
    updated_at: '2026-12-14 10:00:00',
  });
  const goodWh1 = await fetch(`${apiBaseUrl}/api/courier/webhooks/steadfast`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer sf_wh_tok' },
    body: whPayload,
  });
  assert.equal(goodWh1.status, 200);
  const goodWh2 = await fetch(`${apiBaseUrl}/api/courier/webhooks/steadfast`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer sf_wh_tok' },
    body: whPayload,
  });
  const goodWh2Json = await goodWh2.json();
  assert.equal(goodWh2Json.duplicate, true);

  // Customer tracking authorization: retail user sees own order, cannot see wholesale order
  const ownTrack = await fetch(`${apiBaseUrl}/api/orders/${retailOrder.id}/tracking`, {
    headers: { Authorization: `Bearer ${retailToken}` },
  });
  assert.equal(ownTrack.status, 200);
  const ownTrackJson = await ownTrack.json();
  assert.equal(ownTrackJson.data.shipmentStatus, 'DELIVERED');

  const crossTrack = await fetch(`${apiBaseUrl}/api/orders/${wholesaleOrder.id}/tracking`, {
    headers: { Authorization: `Bearer ${retailToken}` },
  });
  assert.equal(crossTrack.status, 403);

  const whTrack = await fetch(`${apiBaseUrl}/api/orders/${wholesaleOrder.id}/tracking`, {
    headers: { Authorization: `Bearer ${wholesaleToken}` },
  });
  assert.equal(whTrack.status, 200);
  const whTrackJson = await whTrack.json();
  assert.equal(whTrackJson.data.courierProvider, 'PATHAO');
});
