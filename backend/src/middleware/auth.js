const jwt = require('jsonwebtoken');
const { env, getEffectiveJwtSecret } = require('../config/env');
const { db: defaultDb } = require('../config/db');
const { TENANT_STORAGE_QUOTA_BYTES, ROLES, ACTIVITY_ACTIONS } = require('../config/constants');
const { generateInviteCode, generateSlug } = require('../utils/crypto');
const { AppError } = require('../utils/errors');

const DEMO_USER = Object.freeze({
  id: '00000000-0000-4000-8000-000000000001',
  email: 'demo@campusdrive.local',
  name: 'Demo Evaluator',
  avatarColor: '#1d36d8',
});

const demoInitPromises = new WeakMap();

async function ensureDemoContext(dbClient) {
  if (!dbClient || (typeof dbClient.isConfigured === 'function' && !dbClient.isConfigured())) {
    return;
  }
  let initPromise = demoInitPromises.get(dbClient);
  if (!initPromise) {
    initPromise = (async () => {
      await dbClient.query(
        `INSERT INTO users (id, name, email, password_hash, avatar_color)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT DO NOTHING`,
        [
          DEMO_USER.id,
          DEMO_USER.name,
          DEMO_USER.email,
          '!demo-mode-disabled-password!',
          DEMO_USER.avatarColor,
        ]
      );

      const { rows: existingMemberships } = await dbClient.query(
        `SELECT tenant_id FROM tenant_members WHERE user_id = $1 LIMIT 1`,
        [DEMO_USER.id]
      );

      if (existingMemberships.length === 0) {
        const name = 'ABES Robotics & AI Club';
        const slug = generateSlug(name);
        const inviteCode = generateInviteCode();

        await dbClient.withTransaction(async (client) => {
          const { rows: tenantRows } = await client.query(
            `INSERT INTO tenants (name, slug, description, department, owner_id, quota_bytes, used_bytes)
             VALUES ($1, $2, $3, $4, $5, $6, 0)
             RETURNING id, name`,
            [
              name,
              slug,
              'Public demo workspace for exploring CampusDrive cloud storage, versioning, and expiring share links.',
              'CSE Department',
              DEMO_USER.id,
              TENANT_STORAGE_QUOTA_BYTES,
            ]
          );
          const tenant = tenantRows[0];

          await client.query(
            `INSERT INTO tenant_members (tenant_id, user_id, role)
             VALUES ($1, $2, $3)
             ON CONFLICT DO NOTHING`,
            [tenant.id, DEMO_USER.id, ROLES.OWNER]
          );

          await client.query(
            `INSERT INTO invitations (tenant_id, code, created_by, expires_at)
             VALUES ($1, $2, $3, NOW() + INTERVAL '365 days')
             ON CONFLICT DO NOTHING`,
            [tenant.id, inviteCode, DEMO_USER.id]
          );

          await client.query(
            `INSERT INTO activity_logs (tenant_id, user_id, action, metadata)
             VALUES ($1, $2, $3, $4::jsonb)`,
            [tenant.id, DEMO_USER.id, ACTIVITY_ACTIONS.TENANT_CREATE, JSON.stringify({ workspaceName: tenant.name, demo: true })]
          );
        });
      }
    })().catch((err) => {
      demoInitPromises.delete(dbClient);
      throw err;
    });
    demoInitPromises.set(dbClient, initPromise);
  }
  await initPromise;
}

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

async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    if (token) {
      try {
        const payload = jwt.verify(token, getEffectiveJwtSecret());
        req.user = {
          id: payload.sub,
          email: payload.email,
          name: payload.name,
        };
        return next();
      } catch {
        if (!env.demoMode) {
          return next(new AppError('Invalid or expired session token.', 401, 'INVALID_TOKEN'));
        }
      }
    }
  }

  if (env.demoMode) {
    try {
      await ensureDemoContext(req.db || defaultDb);
      req.user = {
        id: DEMO_USER.id,
        email: DEMO_USER.email,
        name: DEMO_USER.name,
        isDemo: true,
      };
      req.isDemo = true;
      return next();
    } catch (err) {
      return next(err);
    }
  }

  return next(new AppError('Authentication required.', 401, 'AUTH_REQUIRED'));
}

module.exports = {
  DEMO_USER,
  signToken,
  requireAuth,
};
