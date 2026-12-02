import { describe, expect, it, vi } from 'vitest';

import { getDashboardPeriodOptions } from '@/server/services/dashboard';

vi.mock('@/db', () => ({ db: {} }));

describe('getDashboardPeriodOptions', () => {
  it('returns twelve consecutive periods across year boundaries', () => {
    expect(getDashboardPeriodOptions('2026-01')).toEqual([
      '2026-01',
      '2025-12',
      '2025-11',
      '2025-10',
      '2025-09',
      '2025-08',
      '2025-07',
      '2025-06',
      '2025-05',
      '2025-04',
      '2025-03',
      '2025-02',
    ]);
  });
});
