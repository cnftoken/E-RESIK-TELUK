import { format } from 'date-fns';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { formatWIB, getCurrentPeriod, getPeriodDateRange, nowWIB, startOfDayWIB } from '@/lib/wib';

afterEach(() => vi.useRealTimers());

describe('wib utilities (timezone independent)', () => {
  it('formats a UTC instant in WIB regardless of host timezone', () => {
    const instant = new Date('2026-03-09T17:00:00Z');
    expect(formatWIB(instant, 'yyyy-MM-dd HH:mm')).toBe('2026-03-10 00:00');
  });

  it('derives the WIB business date from a UTC instant near midnight', () => {
    const instant = new Date('2026-03-31T17:30:00Z');
    expect(formatWIB(instant, 'yyyy-MM-dd')).toBe('2026-04-01');
    expect(getCurrentPeriod()).toMatch(/^\\d{4}-\\d{2}$/);
  });

  it('startOfDayWIB keeps the WIB calendar date for an instant', () => {
    const instant = new Date('2026-06-15T10:15:00Z');
    expect(formatWIB(startOfDayWIB(instant), 'yyyy-MM-dd')).toBe('2026-06-15');
  });

  it('nowWIB exposes WIB wall-clock fields for the current instant', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T16:59:59.000Z'));
    const instant = new Date();
    expect(format(nowWIB(), 'yyyy-MM-dd')).toBe(formatWIB(instant, 'yyyy-MM-dd'));
  });

  it('getPeriodDateRange agrees on the month span', () => {
    const range = getPeriodDateRange('2026-02');
    expect(formatWIB(range.start, 'yyyy-MM-dd')).toBe('2026-02-01');
    expect(formatWIB(range.end, 'yyyy-MM-dd')).toBe('2026-02-28');
  });
});
