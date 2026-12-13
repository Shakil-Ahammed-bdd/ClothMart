// backend/src/middlewares/errorMiddleware.js
// Global error handling – 404 catcher and central error responder.
// Updated to respect err.statusCode set by service-layer errors.

/**
 * 404 Not Found handler.
 * Triggered when no route matches the incoming request.
 */
export const notFound = (req, res, next) => {
  const error = new Error(`Route not found – ${req.method} ${req.originalUrl}`);
  res.status(404);
  next(error);
};

/**
 * Central error handler.
 * Respects err.statusCode set in service layer.
 * Hides stack traces in production.
 */
export const errorHandler = (err, _req, res, _next) => {
  // err.statusCode  → set by our service-layer httpError helper
  // res.statusCode  → set by prior notFound handler (404)
  // fallback        → 500 Internal Server Error
  const statusCode =
    err.statusCode ||
    (res.statusCode !== 200 ? res.statusCode : 500);

  res.status(statusCode).json({
    success: false,
    message: err.message || 'An unexpected error occurred',
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
};
