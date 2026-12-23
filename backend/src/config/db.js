const { Pool } = require('pg');
const { env } = require('./env');
const { AppError } = require('../utils/errors');

let pool = null;

function isConfigured() {
  return Boolean(
    env.databaseUrl &&
      !env.databaseUrl.includes('[PROJECT-REF]') &&
      !env.databaseUrl.includes('[PASSWORD]') &&
      !env.databaseUrl.includes('[YOUR-PASSWORD]') &&
      !env.databaseUrl.includes('[YOUR-DATABASE-PASSWORD]') &&
      !env.databaseUrl.includes('YOUR_DB_PASSWORD') &&
      !env.databaseUrl.includes('[REGION]') &&
      !env.databaseUrl.includes('YOUR_REGION')
  );
}

function getPool() {
  if (!isConfigured()) {
    throw new AppError(
      'Database is not configured. Set DATABASE_URL in backend/.env with your Supabase PostgreSQL URI.',
      503,
      'DB_NOT_CONFIGURED'
    );
  }
  if (!pool) {
    pool = new Pool({
      connectionString: env.databaseUrl,
      ssl: env.databaseSsl ? { rejectUnauthorized: false } : false,
      max: 15,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
    pool.on('error', (err) => {
      console.error('[DB] Unexpected pool error:', err.message);
    });
  }
  return pool;
}

const db = {
  isConfigured,
  async testConnection() {
    if (!isConfigured()) {
      return {
        configured: false,
        connected: false,
        status: 'not_configured',
        error: 'DATABASE_URL is not configured in backend/.env',
      };
    }
    const start = Date.now();
    try {
      const { rows } = await getPool().query('SELECT NOW() AS server_time');
      return {
        configured: true,
        connected: true,
        status: 'connected',
        latencyMs: Date.now() - start,
        serverTime: rows[0]?.server_time ? new Date(rows[0].server_time).toISOString() : undefined,
      };
    } catch (err) {
      return {
        configured: true,
        connected: false,
        status: 'error',
        latencyMs: Date.now() - start,
        error: err.message,
      };
    }
  },
  async query(text, params) {
    return getPool().query(text, params);
  },
  async withTransaction(fn) {
    const client = await getPool().connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },
  async close() {
    if (pool) {
      await pool.end();
      pool = null;
    }
  },
};

module.exports = { db };
