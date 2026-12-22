import test from 'node:test';
import assert from 'node:assert/strict';
import { validationResult } from 'express-validator';
import {
  assertAtLeastOneStorefront,
  getProductVisibilityWhere,
  parseCategoryVisibility,
} from '../src/utils/categoryVisibility.js';
import {
  createProductValidator,
  updateProductValidator,
} from '../src/validators/admin.validator.js';

const runValidators = async (validators, body) => {
  const req = { body };
  await Promise.all(validators.map((validator) => validator.run(req)));
  return validationResult(req).array();
};

test('product visibility where clause filters both product and category flags', () => {
  assert.deepEqual(getProductVisibilityWhere('RETAIL'), {
    isActive: true,
    showOnRetail: true,
    category: { isActive: true, showOnRetail: true },
  });
  assert.deepEqual(getProductVisibilityWhere('WHOLESALE'), {
    isActive: true,
    showOnWholesale: true,
    category: { isActive: true, showOnWholesale: true },
  });
  assert.throws(() => getProductVisibilityWhere('UNKNOWN'), TypeError);
});

test('assertAtLeastOneStorefront allows retail-only, wholesale-only, and both, and rejects neither', () => {
  assert.doesNotThrow(() => assertAtLeastOneStorefront(true, false, 'product'));
  assert.doesNotThrow(() => assertAtLeastOneStorefront(false, true, 'product'));
  assert.doesNotThrow(() => assertAtLeastOneStorefront(true, true, 'product'));
  assert.throws(
    () => assertAtLeastOneStorefront(false, false, 'product'),
    (err) => err.statusCode === 400 && /at least one storefront/i.test(err.message)
  );
  assert.throws(
    () => assertAtLeastOneStorefront(false, false, 'category'),
    (err) => err.statusCode === 400 && /category/i.test(err.message)
  );
});

test('product visibility parser handles booleans and boolean strings safely', () => {
  assert.equal(parseCategoryVisibility(undefined, 'showOnRetail', true), true);
  assert.equal(parseCategoryVisibility(true, 'showOnRetail', false), true);
  assert.equal(parseCategoryVisibility(false, 'showOnWholesale', true), false);
  assert.equal(parseCategoryVisibility('true', 'showOnRetail', false), true);
  assert.equal(parseCategoryVisibility('false', 'showOnWholesale', true), false);
  assert.throws(
    () => parseCategoryVisibility('invalid', 'showOnRetail', true),
    (err) => err.statusCode === 400
  );
});

test('product create and update validators accept independent visibility flags and reject invalid values', async () => {
  assert.deepEqual(
    await runValidators(createProductValidator, {
      name: 'Retail Only Tee',
      categoryId: 1,
      basePrice: 500,
      showOnRetail: true,
      showOnWholesale: false,
    }),
    []
  );
  assert.deepEqual(
    await runValidators(createProductValidator, {
      name: 'Wholesale Only Lot',
      categoryId: 1,
      basePrice: 500,
      showOnRetail: false,
      showOnWholesale: true,
    }),
    []
  );
  assert.deepEqual(
    await runValidators(updateProductValidator, {
      showOnRetail: true,
      showOnWholesale: true,
    }),
    []
  );
  const badErrors = await runValidators(updateProductValidator, {
    showOnRetail: 123,
    showOnWholesale: 'maybe',
  });
  assert.ok(badErrors.some((e) => e.path === 'showOnRetail'));
  assert.ok(badErrors.some((e) => e.path === 'showOnWholesale'));
});
