import { describe, expect, it } from 'vitest';

import { AppError } from '@/server/services/errors';
import { assertPeriodeOpen } from '@/server/services/periode-kunci';

function fakeExecutor(locked: boolean) {
  return {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => (locked ? [{ id: 'row' }] : []),
        }),
      }),
    }),
  } as unknown as Parameters<typeof assertPeriodeOpen>[1];
}

describe('assertPeriodeOpen (BR-24)', () => {
  it('allows writes when the period is open', async () => {
    await expect(assertPeriodeOpen('2026-03', fakeExecutor(false))).resolves.toBeUndefined();
  });

  it('blocks writes when the period is closed and not reopened', async () => {
    await expect(assertPeriodeOpen('2026-03', fakeExecutor(true))).rejects.toBeInstanceOf(AppError);
    await expect(assertPeriodeOpen('2026-03', fakeExecutor(true))).rejects.toMatchObject({
      code: 'PERIODE_TERKUNCI',
    });
  });
});
