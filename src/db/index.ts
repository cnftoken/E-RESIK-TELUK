import 'server-only';

import { getEnv } from '@/env';

const env = getEnv();
const adapter =
  env.DB_DRIVER === 'neon'
    ? await import('./adapters/neon')
    : await import('./adapters/pg');

export const db = adapter.db;
export const pool = adapter.pool;
export type Db = typeof db;
