const { createApp } = require('./app');
const { env } = require('./config/env');
const { db } = require('./config/db');
const { storage } = require('./config/storage');

const app = createApp({ db, storage });

const server = app.listen(env.port, async () => {
  console.log(`\nCampusDrive API running on http://localhost:${env.port}`);
  console.log(`  Environment : ${env.nodeEnv}`);
  console.log(`  Roll No     : ${env.rollNo}`);
  console.log(`  Commit      : ${env.gitCommit}`);
  console.log(`  Storage     : ${storage.isConfigured() ? 'Configured (Supabase Private Bucket)' : 'NOT CONFIGURED (set SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY)'}`);
  console.log(`  AI Summary  : ${env.huggingFaceApiKey ? 'Hugging Face Inference API' : 'Local extractive fallback (optional HF key unset)'}`);

  const dbCheck = await db.testConnection();
  if (!dbCheck.configured) {
    console.log('  Database    : NOT CONFIGURED (set DATABASE_URL in backend/.env)\n');
  } else if (dbCheck.connected) {
    console.log(`  Database    : Connected (SELECT NOW() ok in ${dbCheck.latencyMs}ms)\n`);
  } else {
    console.error(`  Database    : CONNECTION FAILED (${dbCheck.error})\n`);
  }
});

function shutdown(signal) {
  console.log(`\nReceived ${signal}. Closing server gracefully...`);
  server.close(async () => {
    await db.close();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
