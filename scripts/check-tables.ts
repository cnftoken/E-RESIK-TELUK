import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import { Pool } from 'pg';

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const result = await pool.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
  console.log(result.rows);
  await pool.end();
}

main().catch(console.error);
