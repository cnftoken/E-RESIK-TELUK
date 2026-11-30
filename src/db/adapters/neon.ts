import 'server-only';

import { Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';

import { getEnv } from '@/env';

import { DATABASE_POOL_CONFIG } from '../pool-config';
import * as schema from '../schema';

const env = getEnv();
const globalForNeon = globalThis as unknown as { neonPool?: Pool };

export const pool =
  globalForNeon.neonPool ??
  new Pool({
    connectionString: env.DATABASE_URL,
    ...DATABASE_POOL_CONFIG,
  });

if (env.NODE_ENV !== 'production') {
  globalForNeon.neonPool = pool;
}

export const db = drizzle(pool, {
  schema,
  logger: env.NODE_ENV === 'development',
});
