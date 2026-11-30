import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import { Pool } from 'pg';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from '../src/db/schema/index.js';

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://e_resik:e_resik_password@localhost:5432/e_resik_teluk',
  max: 1,
});

const db = drizzle(pool, { schema });

async function runMigrations() {
  console.log('🔧 Running migrations...');
  try {
    // This will create tables if they don't exist
    await migrate(db, { migrationsFolder: './drizzle' });
    console.log('✅ Migrations completed!');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

runMigrations().catch(() => process.exit(1));
