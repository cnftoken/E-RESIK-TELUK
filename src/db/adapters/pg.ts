import 'server-only';

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import { getEnv } from '@/env';

import { DATABASE_POOL_CONFIG } from '../pool-config';
import * as schema from '../schema';

const env = getEnv();
const globalForPg = globalThis as unknown as { pgPool?: Pool };

export const pool =
  globalForPg.pgPool ??
  new Pool({
    connectionString: env.DATABASE_URL,
    ...DATABASE_POOL_CONFIG,
  });

if (env.NODE_ENV !== 'production') {
  globalForPg.pgPool = pool;
}

export const db = drizzle(pool, {
  schema,
  logger: env.NODE_ENV === 'development',
});
