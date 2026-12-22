const multer = require('multer');
const { AppError } = require('../utils/errors');
const { env } = require('../config/env');

function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
    code: 'NOT_FOUND',
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        error: 'File exceeds the maximum allowed size of 15 MB.',
        code: 'FILE_TOO_LARGE',
      });
    }
    return res.status(400).json({
      error: `Upload error: ${err.message}`,
      code: 'UPLOAD_ERROR',
    });
  }

  if (err && err.name === 'ZodError') {
    const issues = err.issues || [];
    const firstMsg = issues[0]?.message || 'Validation failed.';
    return res.status(400).json({
      error: firstMsg,
      code: 'VALIDATION_ERROR',
      details: issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }

  if (err instanceof AppError) {
    const body = {
      error: err.message,
      code: err.code,
    };
    if (err.details) body.details = err.details;
    return res.status(err.statusCode).json(body);
  }

  // PostgreSQL unique/foreign key/check constraint mapping
  if (err && err.code) {
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'A record with that unique value already exists.',
        code: 'CONFLICT',
      });
    }
    if (err.code === '22P02') {
      return res.status(400).json({
        error: 'Invalid input syntax.',
        code: 'INVALID_INPUT',
      });
    }
  }

  console.error('[Server Error]', err);
  return res.status(500).json({
    error: env.isProd ? 'An unexpected server error occurred.' : err?.message || 'Internal server error',
    code: 'INTERNAL_ERROR',
  });
}

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = {
  notFoundHandler,
  errorHandler,
  asyncHandler,
};
