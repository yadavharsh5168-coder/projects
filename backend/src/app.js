const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { env } = require('./config/env');
const { db } = require('./config/db');
const { storage } = require('./config/storage');
const { HACKATHON_META, getPublicConfig } = require('./config/constants');
const { createRateLimiters } = require('./middleware/rateLimiters');
const { requireAuth } = require('./middleware/auth');
const { notFoundHandler, errorHandler, asyncHandler } = require('./middleware/errorHandler');

const { createAuthController } = require('./controllers/authController');
const { createTenantController } = require('./controllers/tenantController');
const { createFileController } = require('./controllers/fileController');
const { createShareController } = require('./controllers/shareController');
const { createAnalyticsController } = require('./controllers/analyticsController');

const { createAuthRoutes } = require('./routes/authRoutes');
const { createTenantRoutes } = require('./routes/tenantRoutes');
const { createFileRoutes } = require('./routes/fileRoutes');

function createApp({ db, storage, enableRateLimit, enableAi = true }) {
  const app = express();
  const limiters = createRateLimiters(enableRateLimit);

  // Trust proxy for accurate IPs behind Render / Vercel reverse proxies
  app.set('trust proxy', 1);

  // Security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // CORS with strict origin allowlist
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true); // curl / server-to-server / health checks
        const normalized = origin.replace(/\/+$/, '');
        if (
          env.corsOrigins.includes('*') ||
          env.corsOrigins.includes(normalized) ||
          (!env.isProd && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(normalized))
        ) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS policy.`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  // Friendly root endpoint
  app.get('/', (_req, res) => {
    res.json({
      name: HACKATHON_META.APP_NAME,
      status: 'running',
      endpoints: {
        health: '/health',
        config: '/api/config',
      },
    });
  });

  // Hackathon required /health endpoint
  app.get('/health', async (_req, res) => {
    const dbCheck =
      typeof db.testConnection === 'function'
        ? await db.testConnection()
        : { configured: db.isConfigured(), connected: db.isConfigured(), status: db.isConfigured() ? 'connected' : 'not_configured' };

    res.json({
      roll_no: env.rollNo,
      problem: HACKATHON_META.PROBLEM_NUMBER,
      commit: env.gitCommit,
      status: 'ok',
      timestamp: new Date().toISOString(),
      services: {
        databaseConfigured: dbCheck.configured,
        databaseConnected: dbCheck.connected,
        databaseStatus: dbCheck.status,
        ...(dbCheck.latencyMs !== undefined ? { databaseLatencyMs: dbCheck.latencyMs } : {}),
        ...(dbCheck.error && !dbCheck.connected ? { databaseError: dbCheck.error } : {}),
        storageConfigured: storage.isConfigured(),
        aiProvider: env.huggingFaceApiKey ? 'huggingface' : 'extractive-local',
      },
    });
  });

  // Public fixed configuration endpoint (single source of truth for frontend)
  app.get('/api/config', (_req, res) => {
    res.json({
      ...getPublicConfig(),
      demoMode: env.demoMode,
    });
  });

  // Attach db instance for middleware (e.g., demo mode context)
  app.use((req, _res, next) => {
    req.db = db;
    next();
  });

  // Instantiate controllers
  const authController = createAuthController({ db });
  const tenantController = createTenantController({ db, storage });
  const fileController = createFileController({ db, storage, enableAi });
  const shareController = createShareController({ db, storage });
  const analyticsController = createAnalyticsController({ db });

  // Public share download route (NO auth required)
  app.get('/s/:token', limiters.shareLimiter, asyncHandler(shareController.accessPublicShare));

  // Protected API routes
  app.use('/api', limiters.apiLimiter);
  app.use('/api/auth', createAuthRoutes(authController, limiters));
  app.use('/api/tenants', createTenantRoutes(tenantController, analyticsController, shareController));
  app.use('/api/files', createFileRoutes(fileController, shareController, limiters));
  app.delete('/api/shares/:shareId', requireAuth, asyncHandler(shareController.revokeShareLink));

  // Error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp({ db, storage });
app.createApp = createApp;

module.exports = app;
