// backend/src/app.js
// Express application – CORS, body parsing, Morgan logger, route mounting.

import path    from 'path';
import express from 'express';
import cors    from 'cors';
import morgan  from 'morgan';
import { notFound, errorHandler } from './middlewares/errorMiddleware.js';

// ── Route imports ─────────────────────────────────────────────
import authRoutes         from './routes/auth.routes.js';
import productRoutes      from './routes/product.routes.js';
import categoryRoutes     from './routes/category.routes.js';
import wholesaleRoutes    from './routes/wholesale.routes.js';
import adminRoutes        from './routes/admin.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import orderRoutes        from './routes/order.routes.js';
import reservationRoutes  from './routes/reservation.routes.js';
import reviewRoutes       from './routes/review.routes.js';
import wishlistRoutes     from './routes/wishlist.routes.js';
import returnRoutes       from './routes/return.routes.js';
import supportRoutes      from './routes/support.routes.js';
import supportChatRoutes  from './routes/supportChat.routes.js';
import storefrontRoutes   from './routes/storefront.routes.js';
import courierRoutes      from './routes/courier.routes.js';
import businessFinanceRoutes from './routes/businessFinance.routes.js';

const app = express();

// ── CORS ──────────────────────────────────────────────────────
const normalizeOrigin = (value) =>
  typeof value === 'string' ? value.trim().replace(/\/+$/, '') : '';

const envOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

export const allowedOrigins = new Set([
  'https://clothmart.app',
  'https://www.clothmart.app',
  'https://clothmartshop.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  ...envOrigins,
]);

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true);
    const normalizedOrigin = normalizeOrigin(origin);
    if (
      allowedOrigins.has(normalizedOrigin) ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalizedOrigin)
    ) {
      return callback(null, true);
    }
    const corsError = new Error(`Origin ${origin} not allowed by CORS`);
    corsError.statusCode = 403;
    return callback(corsError);
  },
  credentials:          true,
  methods:              ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders:       ['Content-Type', 'Authorization', 'x-cart-session', 'X-Cart-Session'],
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// ── Body Parsers ──────────────────────────────────────────────
app.use(
  express.json({
    limit: '10mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf.toString('utf8');
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── HTTP Logger (dev only) ────────────────────────────────────
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// ── Health Check ──────────────────────────────────────────────
app.get('/api', (_req, res) => {
  res.json({
    success: true,
    message: 'Welcome to the ClothMart API',
    health: '/api/health',
    endpoints: [
      '/api/auth',
      '/api/products',
      '/api/categories',
      '/api/wholesale',
      '/api/admin',
      '/api/notifications',
      '/api/orders',
      '/api/reservations',
      '/api/reviews',
      '/api/wishlist',
      '/api/returns',
      '/api/support',
      '/api/storefront',
      '/api/courier',
    ],
  });
});

app.get('/api/health', (_req, res) => {
  res.json({
    success:     true,
    message:     'ClothMart API is running',
    environment: process.env.NODE_ENV || 'development',
    timestamp:   new Date().toISOString(),
  });
});

// ── Static Uploaded Media ─────────────────────────────────────
const uploadsPath = path.resolve(process.cwd(), 'uploads');
app.use('/api/uploads', express.static(uploadsPath, { maxAge: '7d' }));
app.use('/uploads', express.static(uploadsPath, { maxAge: '7d' }));

// ── API Routes ────────────────────────────────────────────────
app.use('/api/auth',          authRoutes);
app.use('/api/products',      productRoutes);
app.use('/api/categories',    categoryRoutes);
app.use('/api/wholesale',     wholesaleRoutes);
app.use('/api/admin/business-finance', businessFinanceRoutes);
app.use('/api/admin',         adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/orders',        orderRoutes);
app.use('/api/reservations',  reservationRoutes);
app.use('/api/reviews',       reviewRoutes);
app.use('/api/wishlist',      wishlistRoutes);
app.use('/api/returns',       returnRoutes);
app.use('/api/support',       supportRoutes);
app.use('/api/support-chat',  supportChatRoutes);
app.use('/api/storefront',    storefrontRoutes);
app.use('/api/courier',       courierRoutes);

// ── 404 & Global Error Handler ────────────────────────────────
app.use(notFound);
app.use(errorHandler);

export default app;
