const fs = require('fs');
const path = require('path');
const { db } = require('../config/db');

async function runMigrations() {
  const migrationsDir = path.resolve(__dirname, '../../../database/migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  console.log(`Running ${files.length} migration(s)...`);
  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    console.log(`  -> Applying ${file}`);
    await db.query(sql);
  }
  console.log('All migrations applied successfully.');
  await db.close();
}

runMigrations().catch(async (err) => {
  console.error('Migration failed:', err.message);
  await db.close();
  process.exit(1);
});
