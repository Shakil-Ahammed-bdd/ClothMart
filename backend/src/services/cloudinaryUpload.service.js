import crypto from 'node:crypto';
import fs from 'node:fs/promises';

const isConfigured = () => {
  const values = [
    process.env.CLOUDINARY_CLOUD_NAME,
    process.env.CLOUDINARY_API_KEY,
    process.env.CLOUDINARY_API_SECRET,
  ];
  return values.every((value) => value && !value.includes('your_'));
};

export const isCloudinaryConfigured = isConfigured;

const isProductionRuntime = () =>
  process.env.NODE_ENV === 'production' ||
  ['production', 'preview'].includes(process.env.VERCEL_ENV) ||
  (Boolean(process.env.VERCEL) && process.env.VERCEL_ENV !== 'development');

const removeTempFile = (file) =>
  file?.path ? fs.unlink(file.path).catch(() => {}) : Promise.resolve();

export const assertCloudinaryConfiguredForProduction = async (files) => {
  if (!isProductionRuntime() || isConfigured()) return;

  await Promise.all((files || []).map(removeTempFile));
  const error = new Error(
    'Image uploads are not configured. Set the Cloudinary credentials in the backend environment.'
  );
  error.statusCode = 503;
  throw error;
};

export const uploadFileToCloudinary = async (file, folder) => {
  const uploadParams = createCloudinaryUploadSignature(folder);
  const { cloudName, apiKey, timestamp, publicId, signature } = uploadParams;

  const form = new FormData();
  const buffer = Buffer.isBuffer(file.buffer) ? file.buffer : await fs.readFile(file.path);
  form.append('file', new Blob([buffer], { type: file.mimetype }), file.originalname);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('public_id', publicId);
  form.append('allowed_formats', 'jpg,jpeg,png,webp');
  form.append('signature', signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });
  if (!response.ok) {
    throw new Error('Cloudinary image upload failed. Please try again.');
  }

  const data = await response.json();
  if (!data.secure_url) {
    throw new Error('Cloudinary returned no secure image URL. Please try again.');
  }
  await removeTempFile(file);
  return data.secure_url;
};

export const createCloudinaryUploadSignature = (folder) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!isConfigured()) {
    const error = new Error('Cloudinary image uploads are not configured.');
    error.statusCode = 503;
    throw error;
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = crypto.randomUUID();
  const signaturePayload =
    `allowed_formats=jpg,jpeg,png,webp&folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(signaturePayload).digest('hex');
  return { cloudName, apiKey, timestamp, folder, publicId, signature };
};

export const storeUploadedImage = async (file, { folder, localUrl }) => {
  if (!isConfigured()) {
    if (isProductionRuntime()) {
      await removeTempFile(file);
      const error = new Error(
        'Image uploads are not configured. Set the Cloudinary credentials in the backend environment.'
      );
      error.statusCode = 503;
      throw error;
    }
    return { url: localUrl, storage: 'local' };
  }

  try {
    const url = await uploadFileToCloudinary(file, folder);
    return { url, storage: 'cloudinary' };
  } catch {
    if (isProductionRuntime()) {
      await removeTempFile(file);
      const uploadError = new Error('Cloudinary image upload failed. Please try again.');
      uploadError.statusCode = 502;
      throw uploadError;
    }
    return { url: localUrl, storage: 'local' };
  }
};
