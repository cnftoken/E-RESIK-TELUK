import 'server-only';

import { getEnv } from '@/env';

import { createNeonAdapter } from './adapters/neon';
import { createPgAdapter } from './adapters/pg';

const env = getEnv();
const adapter = env.DB_DRIVER === 'neon' ? createNeonAdapter() : createPgAdapter();

export const db = adapter.db;
export const pool = adapter.pool;
export type Db = typeof db;
