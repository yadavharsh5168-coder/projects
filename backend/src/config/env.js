const { execSync } = require('child_process');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function resolveGitCommit() {
  if (process.env.RENDER_GIT_COMMIT) return process.env.RENDER_GIT_COMMIT.trim();
  if (process.env.GIT_COMMIT && process.env.GIT_COMMIT !== 'YOUR_GIT_COMMIT_HASH') {
    return process.env.GIT_COMMIT.trim();
  }
  try {
    return execSync('git rev-parse --short HEAD', {
      stdio: ['ignore', 'pipe', 'ignore'],
      cwd: path.resolve(__dirname, '../../..'),
    })
      .toString()
      .trim();
  } catch {
    return process.env.GIT_COMMIT || 'YOUR_GIT_COMMIT_HASH';
  }
}

function parseOrigins(raw) {
  if (!raw) return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  return raw
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

const isTestRunner =
  process.env.NODE_ENV === 'test' ||
  Boolean(process.env.NODE_TEST_CONTEXT) ||
  process.argv.some((arg) => arg.endsWith('.test.js') || arg === '--test');

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  demoMode: isTestRunner
    ? process.env.DEMO_MODE === 'true'
    : process.env.DEMO_MODE !== 'false',
  port: Number(process.env.PORT) || 5000,
  corsOrigins: parseOrigins(process.env.CORS_ORIGIN),
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || `http://localhost:${Number(process.env.PORT) || 5000}`).replace(/\/+$/, ''),
  rollNo: process.env.ROLL_NO || 'YOUR_ROLL_NUMBER',
  gitCommit: resolveGitCommit(),
  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === 'test' ? 'campusdrive-test-secret-key-min-32-chars!!' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  databaseUrl: process.env.DATABASE_URL || '',
  databaseSsl: process.env.DATABASE_SSL !== 'false',
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  supabaseBucket: process.env.SUPABASE_STORAGE_BUCKET || 'campusdrive-files',
  signedUrlExpirySeconds: Number(process.env.SIGNED_URL_EXPIRY_SECONDS) || 120,
  huggingFaceApiKey: process.env.HUGGINGFACE_API_KEY || '',
  huggingFaceSummaryModel: process.env.HUGGINGFACE_SUMMARY_MODEL || 'facebook/bart-large-cnn',
};

function getEffectiveJwtSecret() {
  if (env.jwtSecret && env.jwtSecret.length >= 16) return env.jwtSecret;
  if (env.isProd) {
    throw new Error('JWT_SECRET environment variable must be configured with at least 16 characters in production.');
  }
  return 'campusdrive-dev-only-change-in-production-32ch';
}

module.exports = {
  env,
  getEffectiveJwtSecret,
};
