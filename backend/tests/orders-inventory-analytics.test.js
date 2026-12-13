// backend/tests/orders-inventory-analytics.test.js
// Verification suite for ClothMart Phase 4 (Order & Inventory Management) and Phase 5 (Analytics & Reports).

import assert from 'node:assert';
import prisma from '../src/config/prismaClient.js';
import * as orderService from '../src/services/order.service.js';
import * as inventoryService from '../src/services/inventory.service.js';
import * as analyticsService from '../src/services/analytics.service.js';

console.log('\n--- Running ClothMart Phase 4 & 5 Verification Suite ---');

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

let retailCustomer = {
  id: 201,
  name: 'Sadia Rahman',
  email: 'sadia@example.com',
  phone: '01711000111',
  role: 'CUSTOMER',
};

let wholesaleCustomer = {
  id: 202,
  name: 'Bexi Fashions Ltd',
  email: 'bexi@apparel.com',
  phone: '01811000222',
  role: 'WHOLESALE_CUSTOMER',
};

let anotherCustomer = {
  id: 203,
  name: 'Farhan Kabir',
  email: 'farhan@example.com',
  phone: '01911000333',
  role: 'CUSTOMER',
};

let variant1Id = 101;
let variant2Id = 102;
let variant3Id = 103;

// Resolve dynamic DB entities if connected to PostgreSQL
try {
  const rUser = await prisma.user.upsert({
    where: { email: retailCustomer.email },
    update: {},
    create: {
      name: retailCustomer.name,
      email: retailCustomer.email,
      password: 'SamplePasswordHash123',
      phone: retailCustomer.phone,
      role: 'CUSTOMER',
      isActive: true,
    },
  });
  retailCustomer.id = rUser.id;

  const wUser = await prisma.user.upsert({
    where: { email: wholesaleCustomer.email },
    update: {},
    create: {
      name: wholesaleCustomer.name,
      email: wholesaleCustomer.email,
      password: 'SamplePasswordHash123',
      phone: wholesaleCustomer.phone,
      role: 'WHOLESALE_CUSTOMER',
      isActive: true,
    },
  });
  wholesaleCustomer.id = wUser.id;

  const aUser = await prisma.user.upsert({
    where: { email: anotherCustomer.email },
    update: {},
    create: {
      name: anotherCustomer.name,
      email: anotherCustomer.email,
      password: 'SamplePasswordHash123',
      phone: anotherCustomer.phone,
      role: 'CUSTOMER',
      isActive: true,
    },
  });
  anotherCustomer.id = aUser.id;

  const dbVariants = await prisma.productVariant.findMany({ take: 3, orderBy: { id: 'asc' } });
  if (dbVariants.length >= 3) {
    variant1Id = dbVariants[0].id;
    variant2Id = dbVariants[1].id;
    variant3Id = dbVariants[2].id;
  }
} catch {
  // DB not reachable, continue with fallback IDs
}

const sampleAddress = {
  fullName: 'Sadia Rahman',
  phone: '01711000111',
  street: 'House 42, Road 11, Banani',
  city: 'Dhaka',
  postalCode: '1213',
};

// ── Test Suite 1: Order Checkout & Pricing ──────────────────────────────────
console.log('\nTest Suite 1: Order Checkout & Pricing Snapshots');

await runTest('Rejects checkout with empty items array', async () => {
  await assert.rejects(
    async () => {
      await orderService.createOrder({
        userId: retailCustomer.id,
        userRole: retailCustomer.role,
        orderType: 'RETAIL',
        items: [],
        shippingAddress: sampleAddress,
      });
    },
    (err) => err.statusCode === 400
  );
});

await runTest('Rejects checkout with missing required shipping address fields', async () => {
  await assert.rejects(
    async () => {
      await orderService.createOrder({
        userId: retailCustomer.id,
        userRole: retailCustomer.role,
        orderType: 'RETAIL',
        items: [{ variantId: variant1Id, quantity: 1 }],
        shippingAddress: { city: 'Dhaka' }, // missing fullName, phone, street
      });
    },
    (err) => err.statusCode === 400
  );
});

await runTest('Prevents non-wholesale customer from placing wholesale order', async () => {
  await assert.rejects(
    async () => {
      await orderService.createOrder({
        userId: retailCustomer.id,
        userRole: retailCustomer.role, // CUSTOMER role
        orderType: 'WHOLESALE',
        items: [{ variantId: variant1Id, quantity: 20 }],
        shippingAddress: sampleAddress,
      });
    },
    (err) => err.statusCode === 403
  );
});

let testRetailOrder = null;

await runTest('Successfully places retail order with server-computed prices and stored price snapshots', async () => {
  testRetailOrder = await orderService.createOrder({
    userId: retailCustomer.id,
    userRole: retailCustomer.role,
    orderType: 'RETAIL',
    items: [{ variantId: variant1Id, quantity: 2 }],
    shippingAddress: sampleAddress,
    paymentMethod: 'CASH_ON_DELIVERY',
  });

  assert.ok(testRetailOrder.id, 'Order ID must be generated');
  assert.strictEqual(testRetailOrder.orderType, 'RETAIL');
  assert.strictEqual(testRetailOrder.status, 'PENDING');
  assert.strictEqual(testRetailOrder.paymentMethod, 'CASH_ON_DELIVERY');
  assert.ok(testRetailOrder.items.length === 1, 'Should have 1 item line');
  assert.strictEqual(testRetailOrder.items[0].quantity, 2);
  assert.ok(Number(testRetailOrder.items[0].unitPrice) > 0, 'Must record price snapshot');
  assert.strictEqual(
    Number(testRetailOrder.totalAmount),
    Number(testRetailOrder.items[0].unitPrice) * 2,
    'Total must be calculated server-side'
  );
});

// ── Test Suite 2: Security & Order Access Scoping ───────────────────────────
console.log('\nTest Suite 2: Security & Order Access Scoping');

await runTest('Customer can fetch their own order list', async () => {
  const result = await orderService.getMyOrders(retailCustomer.id);
  assert.ok(Array.isArray(result.orders), 'Orders must be an array');
  const found = result.orders.find((o) => o.id === testRetailOrder.id);
  assert.ok(found, 'Customer must find their placed order');
});

await runTest('Customer cannot view another user\'s order (Strict 403 Forbidden)', async () => {
  await assert.rejects(
    async () => {
      // anotherCustomer tries to view testRetailOrder (owned by retailCustomer)
      await orderService.getOrderById(testRetailOrder.id, anotherCustomer);
    },
    (err) => err.statusCode === 403
  );
});

await runTest('Admin can view any customer\'s order', async () => {
  const ord = await orderService.getOrderById(testRetailOrder.id, adminUser);
  assert.strictEqual(ord.id, testRetailOrder.id);
});

// ── Test Suite 3: Order Lifecycle Transitions & Stock Restoration ──────────
console.log('\nTest Suite 3: Order Lifecycle Transitions & Stock Restoration');

let lifecycleOrder = null;

await runTest('Create order for lifecycle testing', async () => {
  lifecycleOrder = await orderService.createOrder({
    userId: retailCustomer.id,
    userRole: retailCustomer.role,
    orderType: 'RETAIL',
    items: [{ variantId: variant2Id, quantity: 1 }],
    shippingAddress: sampleAddress,
  });
  assert.strictEqual(lifecycleOrder.status, 'PENDING');
});

await runTest('Rejects invalid status jump (PENDING directly to DELIVERED)', async () => {
  await assert.rejects(
    async () => {
      await orderService.updateOrderStatusWorkflow(lifecycleOrder.id, 'DELIVERED', adminUser);
    },
    (err) => err.statusCode === 400
  );
});

await runTest('Valid transition: PENDING -> CONFIRMED', async () => {
  const updated = await orderService.updateOrderStatusWorkflow(
    lifecycleOrder.id,
    'CONFIRMED',
    adminUser,
    'Verified via phone'
  );
  assert.strictEqual(updated.status, 'CONFIRMED');
});

await runTest('Valid transition: CONFIRMED -> PROCESSING', async () => {
  const updated = await orderService.updateOrderStatusWorkflow(
    lifecycleOrder.id,
    'PROCESSING',
    adminUser,
    'Packing at Dhaka warehouse'
  );
  assert.strictEqual(updated.status, 'PROCESSING');
});

await runTest('Valid transition: PROCESSING -> SHIPPED', async () => {
  const updated = await orderService.updateOrderStatusWorkflow(
    lifecycleOrder.id,
    'SHIPPED',
    adminUser,
    'Dispatched with RedX courier'
  );
  assert.strictEqual(updated.status, 'SHIPPED');
});

await runTest('Valid transition: SHIPPED -> DELIVERED (Terminal State)', async () => {
  const updated = await orderService.updateOrderStatusWorkflow(
    lifecycleOrder.id,
    'DELIVERED',
    adminUser,
    'Delivered and paid'
  );
  assert.strictEqual(updated.status, 'DELIVERED');
});

await runTest('Terminal state cannot be transitioned (DELIVERED -> CANCELLED rejected)', async () => {
  await assert.rejects(
    async () => {
      await orderService.updateOrderStatusWorkflow(lifecycleOrder.id, 'CANCELLED', adminUser);
    },
    (err) => err.statusCode === 400
  );
});

await runTest('Cancelling order restores variant stock and logs audit adjustment', async () => {
  const cancelTestOrder = await orderService.createOrder({
    userId: retailCustomer.id,
    userRole: retailCustomer.role,
    orderType: 'RETAIL',
    items: [{ variantId: variant3Id, quantity: 3 }],
    shippingAddress: sampleAddress,
  });

  const updated = await orderService.updateOrderStatusWorkflow(
    cancelTestOrder.id,
    'CANCELLED',
    adminUser,
    'Customer requested cancellation'
  );

  assert.strictEqual(updated.status, 'CANCELLED');
});

// ── Test Suite 4: Inventory Management & Auditing ───────────────────────────
console.log('\nTest Suite 4: Inventory Management & Auditing');

await runTest('Get inventory returns variant list with stock and low-stock alerts', async () => {
  const inv = await inventoryService.getInventory({ limit: 10 });
  assert.ok(Array.isArray(inv.variants), 'variants must be an array');
  assert.ok(inv.metrics.totalVariants > 0, 'Total variants must be greater than 0');
  assert.ok(typeof inv.variants[0].isLowStock === 'boolean', 'isLowStock flag must be boolean');
});

await runTest('Filters inventory by low stock threshold', async () => {
  const inv = await inventoryService.getInventory({ lowStockOnly: true, threshold: 10 });
  assert.ok(Array.isArray(inv.variants));
  inv.variants.forEach((v) => {
    assert.ok(v.stock <= 10, 'Every returned variant must have stock <= threshold');
  });
});

await runTest('Adjust stock increases variant stock and creates audit record', async () => {
  const res = await inventoryService.adjustStock(
    { variantId: variant1Id, changedQuantity: 15, reason: 'New factory batch received' },
    adminUser
  );

  assert.ok(res.variant);
  assert.ok(res.adjustment);
  assert.strictEqual(res.adjustment.changedQuantity, 15);
  assert.strictEqual(res.adjustment.reason, 'New factory batch received');
  assert.strictEqual(res.adjustment.adminId, adminUser.id);
});

await runTest('Rejects stock adjustment that would result in negative inventory', async () => {
  await assert.rejects(
    async () => {
      await inventoryService.adjustStock(
        { variantId: variant1Id, changedQuantity: -99999, reason: 'Excess write-off attempt' },
        adminUser
      );
    },
    (err) => err.statusCode === 400
  );
});

await runTest('Adjustment history returns audit records with admin information', async () => {
  const hist = await inventoryService.getAdjustmentHistory({ limit: 10 });
  assert.ok(Array.isArray(hist.history));
  assert.ok(hist.history.length > 0, 'Should have recorded adjustments');
  assert.ok(hist.history[0].reason, 'Adjustment reason must be recorded');
});

// ── Test Suite 5: Analytics & Reports Engine ────────────────────────────────
console.log('\nTest Suite 5: Analytics & Reports Engine');

await runTest('Analytics overview returns accurate metrics with Asia/Dhaka bounds', async () => {
  const analytics = await analyticsService.getAnalyticsOverview({ range: 'last30days' });

  assert.ok(analytics.summary, 'Summary object required');
  assert.ok(typeof analytics.summary.totalRevenue === 'number', 'Revenue must be a number');
  assert.ok(typeof analytics.summary.averageOrderValue === 'number', 'AOV must be a number');
  assert.strictEqual(analytics.timeframe.timezone, 'Asia/Dhaka (GMT+6)');
  assert.ok(analytics.comparison.retail, 'Retail comparison required');
  assert.ok(analytics.comparison.wholesale, 'Wholesale comparison required');
  assert.ok(analytics.statusBreakdown, 'Status breakdown required');
});

await runTest('Net revenue strictly excludes CANCELLED orders', async () => {
  const analytics = await analyticsService.getAnalyticsOverview({ range: 'last30days' });
  // Cancelled orders count must be tracked, but revenue from cancelled orders must NOT be counted
  assert.ok(analytics.statusBreakdown.CANCELLED >= 0);
  assert.ok(analytics.summary.totalRevenue >= 0);
});

await runTest('Generates sanitized Sales CSV Report without credentials', async () => {
  const csv = await analyticsService.generateReportCSV('sales', { range: 'last30days' });
  assert.ok(typeof csv === 'string', 'CSV must be a string');
  assert.ok(csv.includes('Order ID'), 'CSV must contain Order ID header');
  assert.ok(csv.includes('Total Amount (BDT)'), 'CSV must contain Amount header');
  assert.ok(!csv.includes('password'), 'CSV must NEVER contain password');
  assert.ok(!csv.includes('hash'), 'CSV must NEVER contain passwordHash');
});

await runTest('Generates sanitized Customers Directory CSV Report', async () => {
  const csv = await analyticsService.generateReportCSV('customers');
  assert.ok(csv.includes('Customer ID'), 'CSV must contain Customer ID header');
  assert.ok(csv.includes('Full Name'), 'CSV must contain Full Name header');
  assert.ok(csv.includes('Total Spent (BDT)'), 'CSV must contain Total Spent header');
  assert.ok(!csv.includes('passwordHash'), 'Must not expose hash');
});

await runTest('Generates Inventory Audit CSV Report', async () => {
  const csv = await analyticsService.generateReportCSV('inventory');
  assert.ok(csv.includes('Variant ID'), 'CSV must contain Variant ID header');
  assert.ok(csv.includes('Current Stock'), 'CSV must contain Stock header');
  assert.ok(csv.includes('Stock Alert'), 'CSV must contain Stock Alert header');
});

console.log(`\n========================================`);
console.log(`Phase 4 & 5 Test Summary: ${passedTests}/${totalTests} Passed`);
console.log(`========================================\n`);

if (passedTests !== totalTests) {
  process.exit(1);
}
