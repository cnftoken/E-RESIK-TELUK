import { describe, expect, it } from 'vitest';

import { DATABASE_POOL_CONFIG } from '@/db/pool-config';

describe('database pool configuration', () => {
  it('enforces the PRD connection limit and statement timeout', () => {
    expect(DATABASE_POOL_CONFIG.max).toBe(5);
    expect(DATABASE_POOL_CONFIG.options).toBe('-c statement_timeout=15000');
  });

  it('bounds idle and connection wait times', () => {
    expect(DATABASE_POOL_CONFIG.idleTimeoutMillis).toBe(30_000);
    expect(DATABASE_POOL_CONFIG.connectionTimeoutMillis).toBe(5_000);
  });
});
