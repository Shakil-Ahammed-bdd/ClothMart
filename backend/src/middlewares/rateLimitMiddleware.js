// backend/src/middlewares/rateLimitMiddleware.js
// Lightweight sliding-window IP rate limiter for sensitive auth/OTP endpoints.

import { sendError } from '../utils/apiResponse.js';

export function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 20, message } = {}) {
  const hits = new Map();

  // Periodic cleanup of expired entries
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  }, Math.min(windowMs, 5 * 60 * 1000));
  if (typeof timer.unref === 'function') timer.unref();

  return (req, res, next) => {
    // Allow automated integration tests to bypass IP-wide limits only when explicitly disabled via env
    if (process.env.DISABLE_RATE_LIMIT === 'true') return next();

    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${ip}:${req.baseUrl}${req.path}`;
    const now = Date.now();

    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;
    if (entry.count > max) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      return sendError(
        res,
        message || `Too many requests. Please try again in ${retryAfter} seconds.`,
        429
      );
    }

    return next();
  };
}
