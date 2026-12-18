// backend/src/middlewares/uploadMiddleware.js
// Secure multer upload configuration for product images (JPG, JPEG, PNG, WebP).

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { sendError } from '../utils/apiResponse.js';

export const PRODUCTS_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'products');
export const CATEGORIES_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'categories');
export const BANNERS_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'banners');
export const REVIEWS_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'reviews');
export const RETURNS_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'returns');
export const AVATARS_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'avatars');

const ensureUploadDir = (dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

const isServerlessRuntime = () =>
  process.env.NODE_ENV === 'production' ||
  ['production', 'preview'].includes(process.env.VERCEL_ENV) ||
  (Boolean(process.env.VERCEL) && process.env.VERCEL_ENV !== 'development');

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

/**
 * Verify actual file header magic bytes to prevent spoofed file extensions/MIME types.
 */
export const verifyImageMagicBytes = async (fileOrPath) => {
  let buf;
  if (Buffer.isBuffer(fileOrPath)) {
    buf = fileOrPath.subarray(0, 12);
  } else if (Buffer.isBuffer(fileOrPath?.buffer)) {
    buf = fileOrPath.buffer.subarray(0, 12);
  } else {
    const fh = await fs.promises.open(fileOrPath?.path || fileOrPath, 'r');
    try {
      buf = Buffer.alloc(12);
      const { bytesRead } = await fh.read(buf, 0, 12, 0);
      if (bytesRead < 4) return false;
    } finally {
      await fh.close();
    }
  }
  const bytesRead = buf.length;
  if (bytesRead < 4) return false;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytesRead >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return true;
  }
  // WebP: RIFF....WEBP
  if (
    bytesRead >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return true;
  }
  return false;
};

const makeFilename = (file, prefix) => {
  const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
  const safeExt = ALLOWED_EXTS.has(ext) ? ext : '.jpg';
  const token = crypto.randomBytes(6).toString('hex');
  return `${prefix}-${Date.now()}-${token}${safeExt}`;
};

const makeStorage = (targetDir, prefix) =>
  multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensureUploadDir(targetDir);
      cb(null, targetDir);
    },
    filename: (_req, file, cb) => cb(null, makeFilename(file, prefix)),
  });

const makeUploadStorage = (targetDir, prefix) =>
  isServerlessRuntime() ? multer.memoryStorage() : makeStorage(targetDir, prefix);

const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();
  if (!ALLOWED_MIMES.has(mime) || !ALLOWED_EXTS.has(ext)) {
    const err = new Error('Unsupported image format. Allowed formats: JPG, JPEG, PNG, WebP.');
    err.statusCode = 400;
    return cb(err);
  }
  cb(null, true);
};

const productUploader = multer({
  storage: makeUploadStorage(PRODUCTS_UPLOAD_DIR, 'prod'),
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB per image
    files: 6,
  },
});

const categoryUploader = multer({
  storage: makeUploadStorage(CATEGORIES_UPLOAD_DIR, 'cat'),
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 1,
  },
});

const bannerUploader = multer({
  storage: makeUploadStorage(BANNERS_UPLOAD_DIR, 'banner'),
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 1,
  },
});

const reviewUploader = multer({
  storage: makeStorage(REVIEWS_UPLOAD_DIR, 'rev'),
  fileFilter,
  limits: {
    fileSize: 3 * 1024 * 1024, // 3 MB per review photo
    files: 3,
  },
});

const returnUploader = multer({
  storage: makeStorage(RETURNS_UPLOAD_DIR, 'ret'),
  fileFilter,
  limits: {
    fileSize: 3 * 1024 * 1024, // 3 MB per return/exchange photo
    files: 4,
  },
});

const avatarUploader = multer({
  storage: makeStorage(AVATARS_UPLOAD_DIR, 'avatar'),
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2 MB profile photo
    files: 1,
  },
});

const validateUploadedFilesContent = async (files = []) => {
  for (const file of files) {
    const valid = await verifyImageMagicBytes(file);
    if (!valid) {
      // Remove invalid files immediately
      await Promise.allSettled(
        files.filter((f) => f.path).map((f) => fs.promises.unlink(f.path))
      );
      return false;
    }
  }
  return true;
};

const handleMulterResult = (req, res, next, err, filesList, filenamePrefix) => {
  if (err) {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return sendError(res, 'Image size exceeds the 5 MB limit per file.', 400);
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        return sendError(res, 'Too many files selected in a single upload.', 400);
      }
      return sendError(res, `Upload error: ${err.message}`, 400);
    }
    return sendError(res, err.message || 'Invalid image upload.', err.statusCode || 400);
  }

  validateUploadedFilesContent(filesList)
    .then((ok) => {
      for (const file of filesList) {
        if (!file.filename) {
          file.filename = makeFilename(file, filenamePrefix);
        }
      }
      if (!ok) {
        return sendError(res, 'Invalid or corrupted image file content. Please upload a real JPG, PNG, or WebP image.', 400);
      }
      next();
    })
    .catch(next);
};

export const handleProductImageUpload = (req, res, next) => {
  productUploader.array('images', 6)(req, res, (err) => {
    handleMulterResult(req, res, next, err, req.files || [], 'prod');
  });
};

export const handleCategoryImageUpload = (req, res, next) => {
  categoryUploader.single('image')(req, res, (err) => {
    handleMulterResult(req, res, next, err, req.file ? [req.file] : [], 'cat');
  });
};

export const handleBannerImageUpload = (req, res, next) => {
  bannerUploader.single('image')(req, res, (err) => {
    handleMulterResult(req, res, next, err, req.file ? [req.file] : [], 'banner');
  });
};

export const handleReviewImageUpload = (req, res, next) => {
  reviewUploader.array('images', 3)(req, res, (err) => {
    handleMulterResult(req, res, next, err, req.files || [], 'rev');
  });
};

export const handleReturnImageUpload = (req, res, next) => {
  returnUploader.array('images', 4)(req, res, (err) => {
    handleMulterResult(req, res, next, err, req.files || [], 'ret');
  });
};

export const handleAvatarImageUpload = (req, res, next) => {
  avatarUploader.single('image')(req, res, (err) => {
    handleMulterResult(req, res, next, err, req.file ? [req.file] : [], 'avatar');
  });
};
