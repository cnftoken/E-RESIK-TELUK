import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { TunggakanStatus, UserRole } from '@/lib/domain';
import { addTunggakanFollowUp } from '@/server/actions/tunggakan';

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
}));

vi.mock('@/db', () => ({
  db: {
    transaction: mocks.transaction,
  },
}));
vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/server/services/audit', () => ({ withAudit: vi.fn() }));

const sessionMock = vi.mocked(getServerSession);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('arrears follow-up authorization', () => {
  it('denies roles without the arrears processing permission', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'treasurer-id', role: UserRole.BENDAHARA },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const form = new FormData();
    form.set('tanggal', '2026-12-04');
    form.set('hasil', 'Bertemu warga');
    form.set('catatan', 'Warga menyanggupi pembayaran.');

    await expect(addTunggakanFollowUp('arrears-id', form)).resolves.toEqual({
      error: 'Tidak berhak mengakses',
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('denies fee officers without an assigned region', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'officer-id', role: UserRole.SEKSI_IURAN },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const form = new FormData();
    form.set('tanggal', '2026-12-04');
    form.set('hasil', 'Bertemu warga');
    form.set('catatan', 'Warga menyanggupi pembayaran.');

    await expect(addTunggakanFollowUp('arrears-id', form)).resolves.toEqual({
      error: 'Wilayah belum ditetapkan untuk akun petugas ini.',
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('does not create follow-up history outside the officer assigned region', async () => {
    sessionMock.mockResolvedValue({
      user: {
        id: 'officer-id',
        role: UserRole.SEKSI_IURAN,
        wilayahId: 'region-a',
      },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const query = {
      from: vi.fn(),
      innerJoin: vi.fn(),
      where: vi.fn(),
      for: vi.fn(),
      limit: vi.fn().mockResolvedValue([]),
    };
    query.from.mockReturnValue(query);
    query.innerJoin.mockReturnValue(query);
    query.where.mockReturnValue(query);
    query.for.mockReturnValue(query);

    const tx = {
      select: vi.fn().mockReturnValue(query),
      insert: vi.fn(),
      update: vi.fn(),
    };
    mocks.transaction.mockImplementation(
      (callback: (...args: never[]) => Promise<unknown>) => callback(tx as never)
    );

    const form = new FormData();
    form.set('tanggal', '2026-12-04');
    form.set('hasil', 'Bertemu warga');
    form.set('catatan', 'Warga menyanggupi pembayaran.');

    await expect(addTunggakanFollowUp('arrears-id', form)).resolves.toEqual({
      error: 'Tunggakan tidak ditemukan.',
    });
    expect(tx.select).toHaveBeenCalledOnce();
    expect(tx.insert).not.toHaveBeenCalled();
    expect(tx.update).not.toHaveBeenCalled();
  });

  it('records follow-up history and moves an open arrears record into collection', async () => {
    sessionMock.mockResolvedValue({
      user: {
        id: 'officer-id',
        role: UserRole.SEKSI_IURAN,
        wilayahId: 'region-a',
      },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const query = {
      from: vi.fn(),
      innerJoin: vi.fn(),
      where: vi.fn(),
      for: vi.fn(),
      limit: vi.fn().mockResolvedValue([
        {
          id: 'arrears-id',
          status: TunggakanStatus.TERBUKA,
          ditagihOleh: null,
          ditagihPada: null,
        },
      ]),
    };
    query.from.mockReturnValue(query);
    query.innerJoin.mockReturnValue(query);
    query.where.mockReturnValue(query);
    query.for.mockReturnValue(query);

    const insertValues = vi.fn().mockResolvedValue(undefined);
    const updateWhere = vi.fn().mockResolvedValue(undefined);
    const updateSet = vi.fn().mockReturnValue({ where: updateWhere });
    const tx = {
      select: vi.fn().mockReturnValue(query),
      insert: vi.fn().mockReturnValue({ values: insertValues }),
      update: vi.fn().mockReturnValue({ set: updateSet }),
    };
    mocks.transaction.mockImplementation(
      (callback: (...args: never[]) => Promise<unknown>) => callback(tx as never)
    );

    const form = new FormData();
    form.set('tanggal', '2026-12-04');
    form.set('hasil', 'Bertemu warga');
    form.set('catatan', 'Warga menyanggupi pembayaran minggu depan.');

    await expect(addTunggakanFollowUp('arrears-id', form)).resolves.toEqual({
      success: 'Tindak lanjut penagihan berhasil dicatat.',
    });
    expect(insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        tunggakanId: 'arrears-id',
        petugasId: 'officer-id',
        hasil: 'Bertemu warga',
        catatan: 'Warga menyanggupi pembayaran minggu depan.',
      })
    );
    expect(updateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        status: TunggakanStatus.DALAM_PENAGIHAN,
        ditagihOleh: 'officer-id',
      })
    );
  });

  it('rejects invalid calendar dates before opening a database transaction', async () => {
    sessionMock.mockResolvedValue({
      user: {
        id: 'officer-id',
        role: UserRole.SEKSI_IURAN,
        wilayahId: 'region-a',
      },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const form = new FormData();
    form.set('tanggal', '2026-02-31');
    form.set('hasil', 'Bertemu warga');
    form.set('catatan', 'Warga menyanggupi pembayaran.');

    await expect(addTunggakanFollowUp('arrears-id', form)).resolves.toEqual({
      error: 'Tanggal, hasil, dan catatan tindak lanjut wajib diisi dengan benar.',
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
