import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildProductImageCreateInput,
  normalizeProductImagesInput,
  replaceProductImages,
} from '../src/services/product.service.js';

test('creating a product without images builds an empty ProductImage create list', () => {
  assert.deepEqual(buildProductImageCreateInput(), { create: [] });
  assert.deepEqual(buildProductImageCreateInput([]), { create: [] });
});

test('creating a product with images persists only the explicitly supplied URLs', () => {
  const images = [
    { url: 'https://res.cloudinary.com/shop/image/upload/one.jpg', isPrimary: true },
    { url: 'https://res.cloudinary.com/shop/image/upload/two.jpg', isPrimary: false },
  ];

  assert.deepEqual(buildProductImageCreateInput(images), { create: images });
});

test('normalizing an empty or invalid image list never injects a fallback URL', () => {
  assert.deepEqual(normalizeProductImagesInput([]), []);
  assert.deepEqual(normalizeProductImagesInput([{ url: ' ' }, null]), []);
});

test('editing without an images field leaves existing image rows unchanged', async () => {
  const calls = [];
  const tx = { productImage: {
    deleteMany: async (args) => calls.push(['deleteMany', args]),
    createMany: async (args) => calls.push(['createMany', args]),
  } };

  await replaceProductImages(tx, 88, undefined);

  assert.deepEqual(calls, []);
});

test('editing with unchanged images preserves their Cloudinary URLs', async () => {
  const calls = [];
  const tx = { productImage: {
    deleteMany: async (args) => calls.push(['deleteMany', args]),
    createMany: async (args) => calls.push(['createMany', args]),
  } };
  const image = { url: 'https://res.cloudinary.com/shop/image/upload/keep.jpg', isPrimary: true };

  await replaceProductImages(tx, 88, [image]);

  assert.equal(calls[0][0], 'deleteMany');
  assert.equal(calls[1][0], 'createMany');
  assert.deepEqual(calls[1][1].data, [{ productId: 88, ...image }]);
});

test('intentionally removing all images deletes their rows without inserting a placeholder', async () => {
  const calls = [];
  const tx = { productImage: {
    deleteMany: async (args) => calls.push(['deleteMany', args]),
    createMany: async (args) => calls.push(['createMany', args]),
  } };

  await replaceProductImages(tx, 88, []);

  assert.deepEqual(calls, [['deleteMany', { where: { productId: 88 } }]]);
});
