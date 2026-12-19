import test from 'node:test';
import assert from 'node:assert/strict';
import { createWholesaleCategoriesHandler } from '../src/routes/wholesale.routes.js';
import { getCategoryVisibilityWhere, parseCategoryVisibility } from '../src/utils/categoryVisibility.js';
import { validationResult } from 'express-validator';
import { createCategoryValidator, updateCategoryValidator } from '../src/validators/admin.validator.js';

const categories = [
  {
    id: 10,
    name: 'Retail only',
    slug: 'retail-only',
    imageUrl: 'https://images.example/retail.jpg',
    isActive: true,
    showOnRetail: true,
    showOnWholesale: false,
    _count: { products: 0 },
  },
  {
    id: 11,
    name: 'Wholesale only',
    slug: 'wholesale-only',
    imageUrl: 'https://images.example/wholesale.jpg',
    isActive: true,
    showOnRetail: false,
    showOnWholesale: true,
    _count: { products: 0 },
  },
  {
    id: 12,
    name: 'Both storefronts',
    slug: 'both-storefronts',
    imageUrl: null,
    isActive: true,
    showOnRetail: true,
    showOnWholesale: true,
    _count: { products: 2 },
  },
  {
    id: 13,
    name: 'Hidden',
    slug: 'hidden',
    imageUrl: null,
    isActive: true,
    showOnRetail: false,
    showOnWholesale: false,
    _count: { products: 0 },
  },
];

const createResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test('storefront visibility query maps each storefront to its own flag', () => {
  assert.deepEqual(getCategoryVisibilityWhere('RETAIL'), {
    isActive: true,
    showOnRetail: true,
  });
  assert.deepEqual(getCategoryVisibilityWhere('WHOLESALE'), {
    isActive: true,
    showOnWholesale: true,
  });
  assert.throws(() => getCategoryVisibilityWhere('unknown'), TypeError);
});

test('the four visibility combinations resolve to the expected storefronts', () => {
  const visibleIds = (storefront) => {
    const where = getCategoryVisibilityWhere(storefront);
    const visibilityField = Object.keys(where).find((key) => key.startsWith('showOn'));
    return categories
      .filter((category) => category.isActive && category[visibilityField])
      .map((category) => category.id);
  };

  assert.deepEqual(visibleIds('RETAIL'), [10, 12]);
  assert.deepEqual(visibleIds('WHOLESALE'), [11, 12]);
  assert.equal(visibleIds('RETAIL').includes(13), false);
  assert.equal(visibleIds('WHOLESALE').includes(13), false);
});

test('wholesale categories include empty categories, saved image URLs, and only wholesale-visible rows', async () => {
  let query;
  const handler = createWholesaleCategoriesHandler({
    async findMany(input) {
      query = input;
      const field = Object.keys(input.where).find((key) => key.startsWith('showOn'));
      return categories.filter((category) => category.isActive && category[field]);
    },
  });
  const res = createResponse();
  let nextError;

  await handler(
    { user: { role: 'WHOLESALE_CUSTOMER', wholesaleStatus: 'APPROVED' } },
    res,
    (error) => { nextError = error; }
  );

  assert.equal(nextError, undefined);
  assert.deepEqual(query.where, { isActive: true, showOnWholesale: true });
  assert.equal(query.select.imageUrl, true);
  assert.equal(query.select.showOnRetail, true);
  assert.equal(query.select.showOnWholesale, true);
  assert.equal('some' in (query.where.products || {}), false);
  assert.deepEqual(
    res.body.data.map(({ id, imageUrl, productCount }) => ({ id, imageUrl, productCount })),
    [
      { id: 11, imageUrl: 'https://images.example/wholesale.jpg', productCount: 0 },
      { id: 12, imageUrl: null, productCount: 2 },
    ]
  );
});

test('admin categories can be fetched, but unapproved wholesale access is rejected', async () => {
  let queryCount = 0;
  const handler = createWholesaleCategoriesHandler({
    async findMany() {
      queryCount += 1;
      return [];
    },
  });

  const adminResponse = createResponse();
  await handler({ user: { role: 'ADMIN' } }, adminResponse, assert.fail);
  assert.equal(adminResponse.statusCode, 200);

  const blockedResponse = createResponse();
  await handler({ user: { role: 'WHOLESALE_CUSTOMER', wholesaleStatus: 'PENDING' } }, blockedResponse, assert.fail);
  assert.equal(blockedResponse.statusCode, 403);
  assert.equal(queryCount, 1);
});

test('visibility fields default true and reject values other than booleans', () => {
  assert.equal(parseCategoryVisibility(undefined, 'showOnRetail', true), true);
  assert.equal(parseCategoryVisibility(false, 'showOnRetail', true), false);
  assert.equal(parseCategoryVisibility('false', 'showOnRetail', true), false);
  assert.throws(
    () => parseCategoryVisibility('no', 'showOnRetail', true),
    /showOnRetail must be a boolean value/
  );
});

test('category create and update validators accept independent booleans and reject invalid values', async () => {
  const run = async (validators, body) => {
    const req = { body };
    await Promise.all(validators.map((validator) => validator.run(req)));
    return validationResult(req).array();
  };

  assert.deepEqual(
    await run(createCategoryValidator, {
      name: 'Test Category',
      showOnRetail: true,
      showOnWholesale: false,
    }),
    []
  );
  assert.deepEqual(
    await run(updateCategoryValidator, { showOnRetail: false, showOnWholesale: true }),
    []
  );
  assert.ok(
    (await run(updateCategoryValidator, { showOnRetail: 1 })).some(
      (error) => error.path === 'showOnRetail'
    )
  );
});
