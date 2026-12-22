const jwt = require('jsonwebtoken');
const { getEffectiveJwtSecret } = require('../config/env');
const { AppError } = require('../utils/errors');

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
    },
    getEffectiveJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return next(new AppError('Authentication required.', 401, 'AUTH_REQUIRED'));
  }
  const token = header.slice(7).trim();
  if (!token) {
    return next(new AppError('Authentication token missing.', 401, 'AUTH_REQUIRED'));
  }
  try {
    const payload = jwt.verify(token, getEffectiveJwtSecret());
    req.user = {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
    };
    return next();
  } catch {
    return next(new AppError('Invalid or expired session token.', 401, 'INVALID_TOKEN'));
  }
}

module.exports = {
  signToken,
  requireAuth,
};
