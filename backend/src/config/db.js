const { Pool } = require('pg');
const { env } = require('./env');
const { AppError } = require('../utils/errors');

let pool = null;

function isConfigured() {
  return Boolean(env.databaseUrl && !env.databaseUrl.includes('[PROJECT-REF]'));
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
