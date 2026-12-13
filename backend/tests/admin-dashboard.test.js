// backend/tests/admin-dashboard.test.js
// Verification suite for ClothMart Phase 3: Complete Admin Dashboard.

import assert from 'node:assert';
import prisma from '../src/config/prismaClient.js';
import { adminOnly } from '../src/middlewares/adminMiddleware.js';
import * as adminService from '../src/services/admin.service.js';
import * as productService from '../src/services/product.service.js';
import * as categoryService from '../src/services/category.service.js';

console.log('\n--- Running ClothMart Phase 3 Admin Dashboard Tests ---');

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

const superAdmin = {
  id: 1,
  name: 'Admin',
  email: 'admin@gmail.com',
  role: 'ADMIN',
};

const customerUser = {
  id: 2,
  name: 'Tanvir Hossain',
  email: 'tanvir@gmail.com',
  role: 'CUSTOMER',
};

// ── Test Suite 1: Dashboard Metrics Aggregation ───────────────────────────
console.log('\nTest Suite 1: Dashboard Metrics Aggregation');

await runTest('Dashboard statistics returns all required metrics', async () => {
  const stats = await adminService.getDashboardStats();
  assert.ok(stats.metrics, 'Metrics object must be present');
  assert.ok(typeof stats.metrics.totalProducts === 'number', 'totalProducts must be a number');
  assert.ok(typeof stats.metrics.activeProducts === 'number', 'activeProducts must be a number');
  assert.ok(typeof stats.metrics.totalRetailCustomers === 'number', 'totalRetailCustomers must be a number');
  assert.ok(typeof stats.metrics.totalWholesaleCustomers === 'number', 'totalWholesaleCustomers must be a number');
  assert.ok(typeof stats.metrics.totalOrders === 'number', 'totalOrders must be a number');
  assert.ok(typeof stats.metrics.totalSales === 'number', 'totalSales must be a number');
  assert.ok(Array.isArray(stats.recentOrders), 'recentOrders must be an array');
  assert.ok(Array.isArray(stats.salesOverview), 'salesOverview must be an array');
});

// ── Test Suite 2: Product Management CRUD ─────────────────────────────────
console.log('\nTest Suite 2: Product Management CRUD & Stock Calculation');

let createdProductId = null;

await runTest('Admin can create product with variants, retailPrice, wholesalePrice, and MOQ', async () => {
  const newProduct = await productService.createProduct({
    name: 'Executive Formal Trousers',
    categoryId: 2,
    retailPrice: 1950,
    wholesalePrice: 1100,
    moq: 20,
    isActive: true,
    description: 'Premium poly-viscose wrinkle-free formal trousers designed for office wear.',
    images: [{ url: 'https://images.unsplash.com/photo-example.jpg', isPrimary: true }],
    variants: [
      { size: '32', color: 'Navy Blue', stock: 60, sku: 'TRO-NAV-32' },
      { size: '34', color: 'Navy Blue', stock: 40, sku: 'TRO-NAV-34' },
    ],
  });

  assert.ok(newProduct.id, 'Created product must have an ID');
  assert.strictEqual(newProduct.name, 'Executive Formal Trousers');
  assert.strictEqual(newProduct.retailPrice, 1950);
  assert.strictEqual(newProduct.wholesalePrice, 1100);
  assert.strictEqual(newProduct.moq, 20);

  createdProductId = newProduct.id;
});

await runTest('Admin products list accurately computes variant total stock', async () => {
  const result = await productService.getAdminProducts({ search: 'Executive Formal Trousers' });
  assert.ok(result.products.length > 0, 'Should find created product');
  const found = result.products.find((p) => p.name === 'Executive Formal Trousers');
  assert.ok(found, 'Product must exist in list');
  assert.strictEqual(found.totalStock, 100, 'Total stock should equal sum of variant stocks (60+40=100)');
});

await runTest('Admin can update product prices and MOQ', async () => {
  const updated = await productService.updateProduct(createdProductId, {
    retailPrice: 2050,
    wholesalePrice: 1150,
    moq: 25,
  });

  assert.strictEqual(updated.retailPrice, 2050);
  assert.strictEqual(updated.wholesalePrice, 1150);
  assert.strictEqual(updated.moq, 25);
});

await runTest('Admin can delete a product', async () => {
  const delResult = await productService.deleteProduct(createdProductId);
  assert.ok(delResult.success);
});

// ── Test Suite 3: Category Management & Safe Deletion ─────────────────────
console.log('\nTest Suite 3: Category Management & Safe Deletion Enforcement');

let testCategoryId = null;

await runTest('Admin can create a new category', async () => {
  const cat = await categoryService.createCategory({
    name: 'Ethnic & Festive Wear',
    description: 'Traditional Punjabi and Sherwani collection',
    sortOrder: 10,
  });
  assert.ok(cat.id);
  assert.strictEqual(cat.name, 'Ethnic & Festive Wear');
  assert.strictEqual(cat.slug, 'ethnic-festive-wear');
  testCategoryId = cat.id;
});

await runTest('Admin CANNOT delete a category that has assigned products (Safe Deletion)', async () => {
  try {
    let targetCatId = 1;
    try {
      const catWithProducts = await prisma.category.findFirst({
        where: { products: { some: {} } },
      });
      if (catWithProducts) targetCatId = catWithProducts.id;
    } catch {
      // fallback
    }
    await categoryService.deleteCategory(targetCatId);
    assert.fail('Should have blocked deletion of category with active products');
  } catch (err) {
    assert.strictEqual(err.statusCode, 400);
    assert.ok(err.message.includes('assigned to'), 'Error must mention products assigned');
  }
});

await runTest('Admin can safely delete an empty category without products', async () => {
  const delCat = await categoryService.deleteCategory(testCategoryId);
  assert.ok(delCat.success);
});

// ── Test Suite 4: Customer Management & Status Toggles ────────────────────
console.log('\nTest Suite 4: Customer Management & Status Toggles');

await runTest('Admin can list regular retail customers with order stats', async () => {
  const result = await adminService.getCustomers({ search: 'Tanvir' });
  assert.ok(result.customers.length >= 1);
  const customer = result.customers[0];
  assert.strictEqual(customer.role, 'CUSTOMER');
  assert.ok(customer.ordersCount !== undefined, 'Orders count should be reported');
});

await runTest('Admin can activate and deactivate customer account', async () => {
  const toggle = await adminService.toggleUserStatus(customerUser.id, superAdmin);
  assert.ok(toggle.user);
  assert.strictEqual(typeof toggle.user.isActive, 'boolean');
});

// ── Test Suite 5: Wholesale Customers Directory ───────────────────────────
console.log('\nTest Suite 5: Wholesale Customers Directory');

await runTest('Admin can view approved wholesale customers with business records', async () => {
  const result = await adminService.getWholesaleCustomers({});
  assert.ok(result.wholesaleCustomers.length > 0);
  const wholesaleMerchant = result.wholesaleCustomers[0];
  assert.strictEqual(wholesaleMerchant.role, 'WHOLESALE_CUSTOMER');
  assert.ok(wholesaleMerchant.businessName, 'Business name must be present');
});

// ── Test Suite 6: Admin Management & Security Hardening ───────────────────
console.log('\nTest Suite 6: Admin Account Management & Critical Security Rules');

let createdAdminId = null;

await runTest('Admin can create another administrator account with creator audit', async () => {
  const newAdmin = await adminService.createAdminUser(
    {
      name: 'Operations Manager',
      email: `ops_${Date.now()}@clothmart.com.bd`,
      password: 'SecureAdminPassword2026',
      phone: '01888999000',
    },
    superAdmin
  );

  assert.ok(newAdmin.id);
  assert.strictEqual(newAdmin.role, 'ADMIN');
  assert.strictEqual(newAdmin.createdById, superAdmin.id, 'Creator ID audit trail must be recorded');
  assert.strictEqual(newAdmin.password, undefined, 'Password hash must NEVER be exposed');

  createdAdminId = newAdmin.id;
});

await runTest('Admin CANNOT deactivate their own account (Self-deactivation blocked)', async () => {
  try {
    await adminService.toggleUserStatus(superAdmin.id, superAdmin);
    assert.fail('Should block self-deactivation');
  } catch (err) {
    assert.strictEqual(err.statusCode, 400);
    assert.ok(err.message.includes('own administrative account'));
  }
});

await runTest('Created admin can be deactivated safely by super admin', async () => {
  const toggle = await adminService.toggleUserStatus(createdAdminId, superAdmin);
  assert.strictEqual(toggle.user.isActive, false);
});

// ── Test Suite 7: Store Settings & Orders Audit ───────────────────────────
console.log('\nTest Suite 7: Store Settings & Orders Audit');

await runTest('Admin can view and update platform store settings', async () => {
  const settings = await adminService.getStoreSettings();
  assert.ok(settings.storeName);

  const updated = await adminService.updateStoreSettings({
    supportPhone: '+880 1999-887766',
  });
  assert.strictEqual(updated.supportPhone, '+880 1999-887766');
});

await runTest('Admin can view orders and update order status', async () => {
  const result = await adminService.getAdminOrders({});
  assert.ok(result.orders.length > 0);

  const firstOrder = result.orders[0];
  const updatedOrd = await adminService.updateOrderStatus(firstOrder.id, 'SHIPPED');
  assert.strictEqual(updatedOrd.status, 'SHIPPED');
});

console.log('\n---------------------------------------------------');
console.log(`Results: ${passedTests} Passed, ${totalTests - passedTests} Failed`);
console.log('---------------------------------------------------\n');

if (totalTests - passedTests > 0) {
  process.exit(1);
}
