const rateLimit = require('express-rate-limit');

function createRateLimiters(enabled = process.env.NODE_ENV !== 'test') {
  const noop = (_req, _res, next) => next();
  if (!enabled) {
    return { apiLimiter: noop, authLimiter: noop, shareLimiter: noop, uploadLimiter: noop };
  }

  return {
    apiLimiter: rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 600,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many requests. Please try again later.', code: 'RATE_LIMITED' },
    }),
    authLimiter: rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 40,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many authentication attempts. Please wait a few minutes.', code: 'AUTH_RATE_LIMITED' },
    }),
    shareLimiter: rateLimit({
      windowMs: 10 * 60 * 1000,
      max: 120,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Share download rate limit exceeded.', code: 'SHARE_RATE_LIMITED' },
    }),
    uploadLimiter: rateLimit({
      windowMs: 10 * 60 * 1000,
      max: 60,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many uploads. Please slow down.', code: 'UPLOAD_RATE_LIMITED' },
    }),
  };
}

module.exports = { createRateLimiters };
