import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, test } from 'node:test';
import { Readable } from 'node:stream';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  assertCloudinaryConfiguredForProduction,
  storeUploadedImage,
} from '../src/services/cloudinaryUpload.service.js';
import { adminOnly } from '../src/middlewares/adminMiddleware.js';
import { protect } from '../src/middlewares/authMiddleware.js';
const {
  createImageUploadSignatures,
  uploadProductImages,
  uploadCategoryImage,
  uploadBannerImage,
} = await import('../src/controllers/admin.controller.js');

const originalRuntimeEnv = {
  NODE_ENV: process.env.NODE_ENV,
  VERCEL: process.env.VERCEL,
  VERCEL_ENV: process.env.VERCEL_ENV,
};
process.env.NODE_ENV = 'production';
process.env.VERCEL = '1';
const {
  handleProductImageUpload,
  handleCategoryImageUpload,
  handleBannerImageUpload,
} = await import('../src/middlewares/uploadMiddleware.js');
for (const [key, value] of Object.entries(originalRuntimeEnv)) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}

const originalEnv = {
  NODE_ENV: process.env.NODE_ENV,
  VERCEL: process.env.VERCEL,
  VERCEL_ENV: process.env.VERCEL_ENV,
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
};
const originalFetch = globalThis.fetch;
let tempDir;

before(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'clothmart-cloudinary-test-'));
});

after(async () => {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  globalThis.fetch = originalFetch;
  await fs.rm(tempDir, { recursive: true, force: true });
});

const makeFile = async (name = 'test-image.png') => {
  const filePath = path.join(tempDir, `${Date.now()}-${Math.random()}-${name}`);
  await fs.writeFile(filePath, 'test image content');
  return {
    path: filePath,
    filename: name,
    originalname: name,
    mimetype: 'image/png',
    size: 18,
  };
};

const setCloudinaryConfig = () => {
  process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
  process.env.CLOUDINARY_API_KEY = 'test-key';
  process.env.CLOUDINARY_API_SECRET = 'test-secret';
};

const invokeUploadController = async (handler, req) => {
  let response;
  const res = {
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      response = body;
      return this;
    },
  };
  await handler(req, res, (error) => {
    if (error) throw error;
  });
  return { statusCode: res.statusCode, body: response };
};

test('admin signature endpoint creates short-lived folder-specific upload credentials without the API secret', async () => {
  process.env.NODE_ENV = 'production';
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  setCloudinaryConfig();

  for (const [kind, folder, count] of [
    ['products', 'clothmart/products', 2],
    ['categories', 'clothmart/categories', 1],
    ['banners', 'clothmart/banners', 1],
  ]) {
    const files = Array.from({ length: count }, (_, index) => ({
      name: `image-${index}.png`,
      type: 'image/png',
      size: 1024,
    }));
    const result = await invokeUploadController(createImageUploadSignatures, {
      body: { kind, files },
    });
    const uploads = result.body.data.uploads;
    assert.equal(result.body.data.storage, 'cloudinary');
    assert.equal(uploads.length, count);
    assert.ok(uploads.every((upload) => upload.folder === folder));
    assert.ok(uploads.every((upload) => upload.cloudName === 'test-cloud'));
    assert.ok(uploads.every((upload) => upload.apiKey === 'test-key'));
    assert.equal(new Set(uploads.map((upload) => upload.publicId)).size, count);
    for (const upload of uploads) {
      const payload = `allowed_formats=jpg,jpeg,png,webp&folder=${folder}&public_id=${upload.publicId}&timestamp=${upload.timestamp}test-secret`;
      const expectedSignature = crypto.createHash('sha1').update(payload).digest('hex');
      assert.equal(upload.signature, expectedSignature);
    }
    assert.equal(JSON.stringify(result.body).includes('test-secret'), false);
  }
});

test('production upload signature endpoint rejects missing Cloudinary credentials', async () => {
  process.env.NODE_ENV = 'development';
  process.env.VERCEL = '1';
  process.env.VERCEL_ENV = 'production';
  delete process.env.CLOUDINARY_CLOUD_NAME;
  delete process.env.CLOUDINARY_API_KEY;
  delete process.env.CLOUDINARY_API_SECRET;

  await assert.rejects(
    invokeUploadController(createImageUploadSignatures, {
      body: { kind: 'products', files: [{ name: 'one.png', type: 'image/png', size: 1024 }] },
    }),
    (error) => error.statusCode === 503 && /Cloudinary credentials/.test(error.message)
  );
});

test('uploads products, categories, and banners to their own Cloudinary folders', async () => {
  process.env.NODE_ENV = 'development';
  setCloudinaryConfig();
  const folders = [
    ['clothmart/products', '/api/uploads/products/local.png'],
    ['clothmart/categories', '/api/uploads/categories/local.png'],
    ['clothmart/banners', '/api/uploads/banners/local.png'],
  ];

  for (const [folder, localUrl] of folders) {
    let request;
    globalThis.fetch = async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => ({ secure_url: `https://cdn.example/${folder}.png` }) };
    };
    const file = await makeFile();
    const result = await storeUploadedImage(file, { folder, localUrl });

    assert.equal(request.url, 'https://api.cloudinary.com/v1_1/test-cloud/image/upload');
    assert.equal(request.options.body.get('folder'), folder);
    assert.equal(result.url, `https://cdn.example/${folder}.png`);
    assert.equal(result.storage, 'cloudinary');
    await assert.rejects(fs.access(file.path));
  }
});

test('product, category, and banner handlers upload to Cloudinary and return secure URLs', async () => {
  process.env.NODE_ENV = 'production';
  delete process.env.VERCEL;
  setCloudinaryConfig();
  const folders = [];
  globalThis.fetch = async (_url, options) => {
    const folder = options.body.get('folder');
    folders.push(folder);
    const uploadedFile = options.body.get('file');
    return {
      ok: true,
      json: async () => ({ secure_url: `https://cdn.example/${folder}/${uploadedFile.name}` }),
    };
  };
  const productFiles = [
    { buffer: Buffer.from('product one'), filename: 'one.png', originalname: 'one.png', mimetype: 'image/png', size: 11 },
    { buffer: Buffer.from('product two'), filename: 'two.png', originalname: 'two.png', mimetype: 'image/png', size: 11 },
  ];
  const categoryFile = {
    buffer: Buffer.from('category'), filename: 'cat.png', originalname: 'cat.png', mimetype: 'image/png', size: 8,
  };
  const bannerFile = {
    buffer: Buffer.from('banner'), filename: 'banner.png', originalname: 'banner.png', mimetype: 'image/png', size: 6,
  };

  const products = await invokeUploadController(uploadProductImages, { files: productFiles });
  const category = await invokeUploadController(uploadCategoryImage, { file: categoryFile });
  const banner = await invokeUploadController(uploadBannerImage, { file: bannerFile });

  assert.deepEqual(folders, [
    'clothmart/products',
    'clothmart/products',
    'clothmart/categories',
    'clothmart/banners',
  ]);
  assert.equal(products.statusCode, 201);
  assert.equal(products.body.data.images.length, 2);
  assert.ok(products.body.data.images.every((image) => image.url.startsWith('https://cdn.example/')));
  assert.equal(category.body.data.url, 'https://cdn.example/clothmart/categories/cat.png');
  assert.equal(banner.body.data.url, 'https://cdn.example/clothmart/banners/banner.png');
});

test('uploads multiple product buffers directly without requiring disk paths', async () => {
  process.env.NODE_ENV = 'production';
  delete process.env.VERCEL;
  setCloudinaryConfig();
  const uploadFolders = [];
  globalThis.fetch = async (_url, options) => {
    const form = options.body;
    uploadFolders.push(form.get('folder'));
    assert.ok(form.get('file') instanceof Blob);
    return {
      ok: true,
      json: async () => ({ secure_url: `https://cdn.example/${form.get('file').name}` }),
    };
  };
  const images = [
    { buffer: Buffer.from('first image'), mimetype: 'image/png', originalname: 'one.png' },
    { buffer: Buffer.from('second image'), mimetype: 'image/png', originalname: 'two.png' },
  ];
  const results = await Promise.all(
    images.map((file) =>
      storeUploadedImage(file, {
        folder: 'clothmart/products',
        localUrl: '/api/uploads/products/local.png',
      })
    )
  );

  assert.deepEqual(uploadFolders, ['clothmart/products', 'clothmart/products']);
  assert.deepEqual(results.map((item) => item.url), [
    'https://cdn.example/one.png',
    'https://cdn.example/two.png',
  ]);
  assert.ok(results.every((item) => item.storage === 'cloudinary'));
});

const makeMultipartRequest = (fieldName, filename, boundary) => {
  const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\nContent-Type: image/png\r\n\r\n`),
    pngHeader,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  const req = Readable.from([body]);
  req.headers = {
    'content-type': `multipart/form-data; boundary=${boundary}`,
    'content-length': String(body.length),
  };
  req.method = 'POST';
  return req;
};

test('production product, category, and banner multipart middleware uses memory without creating upload directories', async () => {
  const uploaders = [
    { middleware: handleProductImageUpload, field: 'images', prefix: 'prod' },
    { middleware: handleCategoryImageUpload, field: 'image', prefix: 'cat' },
    { middleware: handleBannerImageUpload, field: 'image', prefix: 'banner' },
  ];
  let mkdirCalls = 0;
  const originalMkdirSync = fsSync.mkdirSync;
  fsSync.mkdirSync = (...args) => {
    mkdirCalls += 1;
    return originalMkdirSync(...args);
  };

  try {
    for (const [index, uploader] of uploaders.entries()) {
      const req = makeMultipartRequest(
        uploader.field,
        `${uploader.prefix}.png`,
        `clothmart-boundary-${index}`
      );
      await new Promise((resolve, reject) => {
        uploader.middleware(req, {}, (error) => (error ? reject(error) : resolve()));
      });
      const file = req.files?.[0] || req.file;
      assert.equal(file.path, undefined);
      assert.ok(Buffer.isBuffer(file.buffer));
      assert.match(file.filename, new RegExp(`^${uploader.prefix}-`));
    }
  } finally {
    fsSync.mkdirSync = originalMkdirSync;
  }

  assert.equal(mkdirCalls, 0);
});

test('admin role middleware rejects a non-admin before upload handling', () => {
  let statusCode;
  let responseBody;
  let continued = false;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    },
  };

  adminOnly({ user: { role: 'CUSTOMER' } }, res, () => { continued = true; });

  assert.equal(statusCode, 403);
  assert.equal(responseBody.success, false);
  assert.equal(continued, false);
});

test('authentication middleware rejects unauthenticated image upload requests', async () => {
  let statusCode;
  let responseBody;
  let continued = false;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    },
  };

  await protect({ headers: {} }, res, () => { continued = true; });

  assert.equal(statusCode, 401);
  assert.equal(responseBody.success, false);
  assert.equal(continued, false);
});

test('keeps local disk fallback in development when Cloudinary credentials are absent', async () => {
  process.env.NODE_ENV = 'development';
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  delete process.env.CLOUDINARY_CLOUD_NAME;
  delete process.env.CLOUDINARY_API_KEY;
  delete process.env.CLOUDINARY_API_SECRET;
  const file = await makeFile();
  const localUrl = '/api/uploads/products/local.png';

  const result = await storeUploadedImage(file, { folder: 'clothmart/products', localUrl });

  assert.deepEqual(result, { url: localUrl, storage: 'local' });
  await fs.access(file.path);
});

test('rejects production upload without Cloudinary configuration and removes temporary files', async () => {
  process.env.NODE_ENV = 'development';
  process.env.VERCEL = '1';
  process.env.VERCEL_ENV = 'production';
  delete process.env.CLOUDINARY_CLOUD_NAME;
  delete process.env.CLOUDINARY_API_KEY;
  delete process.env.CLOUDINARY_API_SECRET;
  const files = [await makeFile('one.png'), await makeFile('two.png')];

  await assert.rejects(
    assertCloudinaryConfiguredForProduction(files),
    (error) => error.statusCode === 503 && /Cloudinary credentials/.test(error.message)
  );
  for (const file of files) await assert.rejects(fs.access(file.path));
});

test('does not fall back to ephemeral local storage when production Cloudinary upload fails', async () => {
  process.env.NODE_ENV = 'production';
  setCloudinaryConfig();
  globalThis.fetch = async () => ({ ok: false });
  const file = await makeFile();

  await assert.rejects(
    storeUploadedImage(file, {
      folder: 'clothmart/banners',
      localUrl: '/api/uploads/banners/local.png',
    }),
    (error) => error.statusCode === 502 && /Cloudinary image upload failed/.test(error.message)
  );
  await assert.rejects(fs.access(file.path));
});
