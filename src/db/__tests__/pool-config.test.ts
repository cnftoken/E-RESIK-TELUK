import { describe, expect, it } from 'vitest';

import { DATABASE_POOL_CONFIG } from '@/db/pool-config';

describe('database pool configuration', () => {
  it('enforces the PRD connection limit without unsupported Neon startup parameters', () => {
    expect(DATABASE_POOL_CONFIG.max).toBe(5);
    expect(DATABASE_POOL_CONFIG).not.toHaveProperty('options');
  });

  it('bounds idle and connection wait times', () => {
    expect(DATABASE_POOL_CONFIG.idleTimeoutMillis).toBe(30_000);
    expect(DATABASE_POOL_CONFIG.connectionTimeoutMillis).toBe(5_000);
  });
});
