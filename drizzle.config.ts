import type { Config } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });
dotenv.config();

const migrationUrl = process.env.DATABASE_URL_UNPOOLED;
if (!migrationUrl) {
  throw new Error('DATABASE_URL_UNPOOLED wajib diisi untuk menjalankan Drizzle Studio.');
}

export default {
  schema: './src/db/schema/*',
  out: './migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: migrationUrl,
  },
  verbose: true,
  strict: true,
} satisfies Config;
