import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { SetoranStatus, UserRole } from '@/lib/domain';
import {
  approvePembayaranCancel,
  cancelPembayaran,
  rejectPembayaranCancel,
} from '@/server/actions/pembayaran';

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  transaction: vi.fn(),
  withAudit: vi.fn(),
}));

vi.mock('@/db', () => ({
  db: {
    select: mocks.select,
    transaction: mocks.transaction,
  },
}));
vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/server/services/audit', () => ({ withAudit: mocks.withAudit }));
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


describe('payment cancellation and draft deposits', () => {
  function createTransaction(deposit: { status: SetoranStatus; totalDisetor: bigint | null }) {
    const makeQuery = (rows: unknown[]) => {
      const query: Record<string, unknown> = {};
      for (const method of ['from', 'where', 'for', 'limit']) {
        query[method] = vi.fn().mockReturnValue(query);
      }
      query.limit = vi.fn().mockResolvedValue(rows);
      return query;
    };
    const payment = { id: 'payment-id', dibatalkanPada: null };
    const tx = {
      select: vi
        .fn()
        .mockReturnValueOnce(makeQuery([payment]))
        .mockReturnValueOnce(makeQuery([{ setoranId: 'deposit-id' }]))
        .mockReturnValueOnce(makeQuery([deposit]))
        .mockReturnValueOnce(makeQuery([]))
        .mockReturnValueOnce(makeQuery([])),
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([{ id: 'request-id' }]),
        }),
      }),
    };
    mocks.transaction.mockImplementation(async (callback) => callback(tx));
    mocks.withAudit.mockResolvedValue(undefined);
    return tx;
  }

  it('allows cancellation requests for cash payments still in an unsubmitted daily draft', async () => {
    createTransaction({ status: SetoranStatus.DIAJUKAN, totalDisetor: null });
    sessionMock.mockResolvedValue({
      user: { id: 'treasurer-id', role: UserRole.BENDAHARA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    const formData = new FormData();
    formData.set('alasan', 'Pembayaran salah catat.');

    await expect(cancelPembayaran('payment-id', formData)).resolves.toEqual({
      success: true,
      message: 'Permintaan pembatalan diajukan. Menunggu persetujuan Ketua.',
    });
    expect(mocks.transaction).toHaveBeenCalledOnce();
    expect(mocks.withAudit).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ aksi: 'PEMBAYARAN_CANCEL_REQUEST' })
    );
  });

  it('blocks cancellation requests after the physical deposit has been submitted', async () => {
    createTransaction({ status: SetoranStatus.DIAJUKAN, totalDisetor: 50000n });
    sessionMock.mockResolvedValue({
      user: { id: 'treasurer-id', role: UserRole.BENDAHARA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    const formData = new FormData();
    formData.set('alasan', 'Pembayaran salah catat.');

    await expect(cancelPembayaran('payment-id', formData)).resolves.toEqual({
      error:
        'Pembayaran sudah masuk setoran. Pembatalan harus melalui rekonsiliasi setoran terlebih dahulu.',
    });
  });
});
