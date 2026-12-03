import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { BukuKasStatus, SetoranStatus, UserRole } from '@/lib/domain';
import { closeBukuKas, reopenBukuKas } from '@/server/actions/kas';
import { withAudit } from '@/server/services/audit';

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  withAudit: vi.fn(),
}));

vi.mock('@/db', () => ({
  db: { transaction: mocks.transaction },
}));
vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/server/services/audit', () => ({ withAudit: mocks.withAudit }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const sessionMock = vi.mocked(getServerSession);
const withAuditMock = vi.mocked(withAudit);

beforeEach(() => {
  vi.clearAllMocks();
  sessionMock.mockResolvedValue({
    user: { id: 'ketua-id', role: UserRole.KETUA },
  } as Awaited<ReturnType<typeof getServerSession>>);
});

describe('reopenBukuKas', () => {
  it('requires a substantive reason before opening a closed period', async () => {
    const formData = new FormData();
    formData.set('alasan', '   ');

    await expect(reopenBukuKas('buku-kas-id', formData)).resolves.toEqual({
      error: 'Alasan pembukaan kembali wajib diisi (5–1.000 karakter).',
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('records the reason in the audit trail when reopening a closed period', async () => {
    const selectQuery = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      for: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([{ status: BukuKasStatus.DITUTUP }]),
    };
    const updateQuery = {
      set: vi.fn().mockReturnThis(),
      where: vi.fn().mockResolvedValue(undefined),
    };
    const tx = {
      select: vi.fn().mockReturnValue(selectQuery),
      update: vi.fn().mockReturnValue(updateQuery),
    };
    mocks.transaction.mockImplementation(async (callback) => callback(tx));

    const formData = new FormData();
    formData.set('alasan', 'Koreksi transaksi hasil rekonsiliasi.');

    await expect(reopenBukuKas('buku-kas-id', formData)).resolves.toEqual({ success: true });
    expect(withAuditMock).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        aksi: 'BUKU_KAS_REOPEN',
        entitasId: 'buku-kas-id',
        dataBaru: {
          status: BukuKasStatus.DIBUKA_KEMBALI,
          alasan: 'Koreksi transaksi hasil rekonsiliasi.',
        },
      })
    );
  });
});

describe('closeBukuKas', () => {
  it('includes reconciled deposit discrepancies in the closing audit record', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'bendahara-id', role: UserRole.BENDAHARA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    const query = (rows: unknown[]) => {
      const builder: Record<string, unknown> = {};
      for (const method of ['from', 'where', 'for', 'limit', 'orderBy']) {
        builder[method] = vi.fn().mockReturnValue(builder);
      }
      builder.then = (resolve: (value: unknown[]) => unknown) =>
        Promise.resolve(rows).then(resolve);
      return builder;
    };

    const discrepancy = {
      id: 'deposit-id',
      nomorSetoran: 'STR-202612-000001',
      status: SetoranStatus.SELISIH,
      totalNominal: 100000n,
      totalDisetor: 95000n,
      alasanSelisih: 'Uang fisik kurang Rp5.000.',
    };
    const tx = {
      select: vi
        .fn()
        .mockReturnValueOnce(
          query([
            {
              status: BukuKasStatus.DRAFT,
              periode: '2026-12',
              saldoAwal: 500000n,
              totalPemasukan: 0n,
              totalPengeluaran: 0n,
              saldoAkhir: 500000n,
            },
          ])
        )
        .mockReturnValueOnce(query([]))
        .mockReturnValueOnce(query([discrepancy]))
        .mockReturnValueOnce(query([])),
      update: vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue(undefined),
        }),
      }),
    };
    mocks.transaction.mockImplementation(async (callback) => callback(tx));

    await expect(closeBukuKas('cash-book-id', new FormData())).resolves.toEqual({
      success: true,
    });
    expect(withAuditMock).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        aksi: 'BUKU_KAS_CLOSE',
        entitasId: 'cash-book-id',
        dataBaru: expect.objectContaining({
          totalPemasukan: '95000',
          saldoAkhir: '595000',
          setoranSelisih: [
            {
              id: 'deposit-id',
              nomorSetoran: 'STR-202612-000001',
              totalNominal: '100000',
              totalDisetor: '95000',
              selisih: '-5000',
              alasan: 'Uang fisik kurang Rp5.000.',
            },
          ],
        }),
      })
    );
  });
});
