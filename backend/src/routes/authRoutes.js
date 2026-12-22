const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

function createAuthRoutes(controller, { authLimiter }) {
  const router = express.Router();
  router.post('/register', authLimiter, asyncHandler(controller.register));
  router.post('/login', authLimiter, asyncHandler(controller.login));
  router.get('/me', requireAuth, asyncHandler(controller.me));
  router.patch('/me', requireAuth, asyncHandler(controller.updateMe));
  return router;
}

module.exports = { createAuthRoutes };
