import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { BukuKasStatus, UserRole } from '@/lib/domain';
import { reopenBukuKas } from '@/server/actions/kas';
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
