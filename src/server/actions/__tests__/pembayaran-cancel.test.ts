import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import {
  approvePembayaranCancel,
  rejectPembayaranCancel,
} from '@/server/actions/pembayaran';

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('@/db', () => ({
  db: {
    select: mocks.select,
    transaction: mocks.transaction,
  },
}));
vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/server/services/audit', () => ({ withAudit: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const sessionMock = vi.mocked(getServerSession);

beforeEach(() => {
  vi.clearAllMocks();
  sessionMock.mockResolvedValue({
    user: { id: 'ketua-id', role: UserRole.KETUA },
  } as Awaited<ReturnType<typeof getServerSession>>);
  const query = {
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue([
      {
        id: 'request-id',
        diajukanOleh: 'ketua-id',
        payload: JSON.stringify({
          pembayaranId: 'payment-id',
          alasan: 'Transaksi tercatat ganda.',
        }),
      },
    ]),
  };
  mocks.select.mockReturnValue(query);
});

describe('payment cancellation segregation of duties', () => {
  it('does not allow the requester to approve their own cancellation request', async () => {
    await expect(approvePembayaranCancel('payment-id')).resolves.toEqual({
      error: 'Pengaju permintaan tidak boleh menyetujui pembatalannya sendiri.',
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('does not allow the requester to reject their own cancellation request', async () => {
    const formData = new FormData();
    formData.set('alasan', 'Permintaan tidak sesuai.');

    await expect(rejectPembayaranCancel('payment-id', formData)).resolves.toEqual({
      error: 'Pengaju permintaan tidak boleh memutuskan permintaannya sendiri.',
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
