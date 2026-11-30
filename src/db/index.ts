import { Pool as NeonPool } from '@neondatabase/serverless';
import { drizzle as drizzleNeon } from 'drizzle-orm/neon-serverless';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { Pool as PgPool } from 'pg';

import { getEnv } from '@/env';

import * as schema from './schema';

const env = getEnv();

let dbInstance:
  ReturnType<typeof drizzlePg<typeof schema>> | ReturnType<typeof drizzleNeon<typeof schema>>;
let poolInstance: PgPool | NeonPool;

if (env.DB_DRIVER === 'neon') {
  const pool = new NeonPool({ connectionString: env.DATABASE_URL });
  dbInstance = drizzleNeon(pool, { schema, logger: env.NODE_ENV === 'development' });
  poolInstance = pool;
} else {
  const pool = new PgPool({
    connectionString: env.DATABASE_URL,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
  dbInstance = drizzlePg(pool, { schema, logger: env.NODE_ENV === 'development' });
  poolInstance = pool;
}

export const db = dbInstance;
export const pool = poolInstance;
export type Db = typeof dbInstance;
