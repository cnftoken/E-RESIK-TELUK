import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import { getEnv } from '@/env';

import * as schema from './schema';

const globalForDb = globalThis as unknown as {
  pool: Pool | undefined;
  db: ReturnType<typeof drizzle<typeof schema>> | undefined;
};

function createPool(): Pool {
  const env = getEnv();
  return new Pool({
    connectionString: env.DATABASE_URL,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
}

function createDb(pool: Pool) {
  const env = getEnv();
  return drizzle(pool, { schema, logger: env.NODE_ENV === 'development' });
}

function getPool(): Pool {
  if (!globalForDb.pool) {
    globalForDb.pool = createPool();
  }
  return globalForDb.pool;
}

function getDb() {
  if (!globalForDb.db) {
    globalForDb.db = createDb(getPool());
  }
  return globalForDb.db;
}

type DbType = ReturnType<typeof drizzle<typeof schema>>;
type PoolType = Pool;

const dbProxy = new Proxy({} as DbType, {
  get(_target, prop: keyof DbType) {
    return getDb()[prop];
  },
});

const poolProxy = new Proxy({} as PoolType, {
  get(_target, prop: keyof PoolType) {
    return getPool()[prop];
  },
});

export const db = dbProxy;
export const pool = poolProxy;

export type Db = DbType;
