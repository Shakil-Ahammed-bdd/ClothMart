import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { uploadSignedFileToCloudinary } from '../src/features/admin/services/cloudinaryUpload.js';

const OriginalXMLHttpRequest = globalThis.XMLHttpRequest;

after(() => {
  globalThis.XMLHttpRequest = OriginalXMLHttpRequest;
});

const installMockXhr = ({ status = 200, body }) => {
  let request;
  globalThis.XMLHttpRequest = class MockXMLHttpRequest {
    constructor() {
      this.listeners = {};
      this.upload = { addEventListener: (type, callback) => { this.uploadProgress = callback; } };
      request = this;
    }
    open(method, url) {
      this.method = method;
      this.url = url;
    }
    addEventListener(type, callback) {
      this.listeners[type] = callback;
    }
    send(formData) {
      this.formData = formData;
      this.status = status;
      this.responseText = JSON.stringify(body);
      this.listeners.load();
    }
  };
  return () => request;
};

const file = () => new File(['image bytes'], 'shirt.png', { type: 'image/png' });
const signedParams = {
  cloudName: 'test-cloud',
  apiKey: 'test-key',
  timestamp: 1700000000,
  folder: 'clothmart/products',
  publicId: 'unique-upload-id',
  signature: 'signed-value',
};

test('direct Cloudinary upload uses signed parameters and returns secure_url without sending secrets', async () => {
  const getRequest = installMockXhr({
    body: { secure_url: 'https://res.cloudinary.com/test-cloud/image/upload/product.png' },
  });
  const uploadedFile = file();

  const result = await uploadSignedFileToCloudinary(uploadedFile, signedParams);

  const request = getRequest();
  assert.equal(request.method, 'POST');
  assert.equal(request.url, 'https://api.cloudinary.com/v1_1/test-cloud/image/upload');
  assert.equal(request.formData.get('file').name, 'shirt.png');
  assert.equal(request.formData.get('folder'), 'clothmart/products');
  assert.equal(request.formData.get('public_id'), 'unique-upload-id');
  assert.equal(request.formData.get('allowed_formats'), 'jpg,jpeg,png,webp');
  assert.equal(request.formData.get('signature'), 'signed-value');
  assert.equal(Array.from(request.formData.keys()).includes('api_secret'), false);
  assert.equal('headers' in request, false);
  assert.equal(result.url, 'https://res.cloudinary.com/test-cloud/image/upload/product.png');
  assert.equal(result.storage, 'cloudinary');
});

test('direct Cloudinary failure returns a user-readable upload error', async () => {
  installMockXhr({
    status: 400,
    body: { error: { message: 'Invalid image upload' } },
  });

  await assert.rejects(
    uploadSignedFileToCloudinary(file(), signedParams),
    (error) => error.response?.data?.message === 'Invalid image upload'
  );
});
