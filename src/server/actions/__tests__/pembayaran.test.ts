import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import {
  cancelPembayaran,
  createPembayaran,
  getPembayaranDetailAction,
  listActivePelangganAction,
  listOpenTagihanAction,
  listPembayaranAction,
} from '@/server/actions/pembayaran';
import { getPembayaranDetail, listPembayaran, recordPayment } from '@/server/services/pembayaran';

const mocks = vi.hoisted(() => ({
  dbSelect: vi.fn(),
  dbTransaction: vi.fn(),
  listPembayaran: vi.fn(),
  getPembayaranDetail: vi.fn(),
  recordPayment: vi.fn(),
}));

vi.mock('@/db', () => ({
  db: {
    select: mocks.dbSelect,
    transaction: mocks.dbTransaction,
  },
}));
vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/server/services/audit', () => ({ withAudit: vi.fn() }));
vi.mock('@/server/services/pembayaran', () => ({
  listPembayaran: mocks.listPembayaran,
  getPembayaranDetail: mocks.getPembayaranDetail,
  recordPayment: mocks.recordPayment,
}));

const sessionMock = vi.mocked(getServerSession);
const listPembayaranMock = vi.mocked(listPembayaran);
const getPembayaranDetailMock = vi.mocked(getPembayaranDetail);
const recordPaymentMock = vi.mocked(recordPayment);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('payment authorization', () => {
  it('TC-09: denies payment actions to roles without payment permissions', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.SEKSI_OPERASIONAL },
    } as Awaited<ReturnType<typeof getServerSession>>);

    expect(await listPembayaranAction({})).toEqual({
      error: 'Tidak berhak mengakses pembayaran.',
    });
    expect(await getPembayaranDetailAction('payment-id')).toBeNull();
    expect(await listActivePelangganAction()).toEqual({
      error: 'Tidak berhak mencatat pembayaran.',
    });
    expect(await listOpenTagihanAction('00000000-0000-4000-8000-000000000001')).toEqual({
      error: 'Tidak berhak mencatat pembayaran.',
    });

    expect(listPembayaranMock).not.toHaveBeenCalled();
    expect(getPembayaranDetailMock).not.toHaveBeenCalled();
    expect(mocks.dbSelect).not.toHaveBeenCalled();
  });

  it('denies payment recording to the treasurer', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'treasurer-id', role: UserRole.BENDAHARA },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const formData = new FormData();
    expect(await createPembayaran(formData)).toEqual({ error: 'Tidak berhak mengakses' });
    expect(recordPaymentMock).not.toHaveBeenCalled();
  });

  it('TC-09: limits payment lists to the assigned region for fee officers', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.SEKSI_IURAN, wilayahId: 'region-a' },
    } as Awaited<ReturnType<typeof getServerSession>>);
    listPembayaranMock.mockResolvedValue({ rows: [], total: 0 });

    const result = await listPembayaranAction({ page: 2, pageSize: 10 });

    expect(result).toEqual({ rows: [], total: 0 });
    expect(listPembayaranMock).toHaveBeenCalledWith({
      page: 2,
      pageSize: 10,
      search: undefined,
      metode: undefined,
      pelangganId: undefined,
      wilayahId: 'region-a',
    });
  });


  it('blocks fee officers from requesting cancellation outside their assigned region', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'officer-id', role: UserRole.SEKSI_IURAN, wilayahId: 'region-a' },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const chain = {
      from: vi.fn(),
      where: vi.fn(),
      for: vi.fn(),
      limit: vi
        .fn()
        .mockResolvedValueOnce([
          {
            id: 'payment-id',
            pelangganId: 'customer-id',
            dibatalkanPada: null,
          },
        ])
        .mockResolvedValueOnce([{ wilayahId: 'region-b' }]),
    };
    chain.from.mockReturnValue(chain);
    chain.where.mockReturnValue(chain);
    chain.for.mockReturnValue(chain);

    const tx = { select: vi.fn().mockReturnValue(chain) };
    mocks.dbTransaction.mockImplementation(
      (callback: (...args: never[]) => Promise<unknown>) => callback(tx as never)
    );

    const formData = new FormData();
    formData.set('alasan', 'Salah pencatatan transaksi');

    const result = await cancelPembayaran('payment-id', formData);

    expect(result).toEqual({ error: 'Transaksi pembayaran gagal diproses.' });
    expect(tx.select).toHaveBeenCalledTimes(2);
  });

  it('TC-09: rejects fee officers without an assigned region before listing payments', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.SEKSI_IURAN },
    } as Awaited<ReturnType<typeof getServerSession>>);

    expect(await listPembayaranAction({})).toEqual({
      error: 'Wilayah belum ditetapkan untuk akun petugas ini.',
    });
    expect(listPembayaranMock).not.toHaveBeenCalled();
  });

  it('TC-09: rejects payment recording by a fee officer without a region', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'user-id', role: UserRole.SEKSI_IURAN },
    } as Awaited<ReturnType<typeof getServerSession>>);
    const formData = new FormData();
    formData.set('pelangganId', '00000000-0000-4000-8000-000000000001');
    formData.set('nominal', '1000');
    formData.set('metode', 'tunai');
    formData.set('idempotencyKey', '1234567890123456');
    formData.set('dicatatPada', '2026-12-02T10:00');

    expect(await createPembayaran(formData)).toEqual({
      error: 'Wilayah belum ditetapkan untuk akun petugas ini.',
    });
    expect(recordPaymentMock).not.toHaveBeenCalled();
  });
});
