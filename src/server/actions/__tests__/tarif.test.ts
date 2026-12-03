import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { TarifStatus, UserRole } from '@/lib/domain';
import { approveTarif, createTarif, rejectTarif, submitForApproval } from '@/server/actions/tarif';
import { withAudit } from '@/server/services/audit';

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
const withAuditMock = vi.mocked(withAudit);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('createTarif', () => {
  it('requires a rationale when creating a tariff proposal', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'bendahara-id', role: UserRole.BENDAHARA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    const formData = new FormData();
    formData.set('nama', 'Tarif Rumah Tangga');
    formData.set('kategoriId', 'c4f4e3c2-c0d5-4c1a-8ae6-a281e47419b6');
    formData.set('nominal', '25000');
    formData.set('berlakuMulai', '2026-02-01');

    await expect(createTarif(formData)).resolves.toMatchObject({ error: 'Data tidak valid' });
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('uses the transactionally allocated code and accepts date-input values', async () => {
    const categoryId = 'c4f4e3c2-c0d5-4c1a-8ae6-a281e47419b6';
    const selectQuery = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([{ id: categoryId }]),
    };
    const sequenceQuery = {
      values: vi.fn().mockReturnThis(),
      onConflictDoUpdate: vi.fn().mockReturnThis(),
      returning: vi.fn().mockResolvedValue([{ lastNumber: 2 }]),
    };
    const tariffQuery = {
      values: vi.fn().mockReturnThis(),
      returning: vi.fn().mockResolvedValue([{ id: 'tarif-id' }]),
    };
    const transaction = {
      insert: vi.fn().mockReturnValueOnce(sequenceQuery).mockReturnValueOnce(tariffQuery),
    };

    sessionMock.mockResolvedValue({
      user: { id: 'bendahara-id', role: UserRole.BENDAHARA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    mocks.select.mockReturnValue(selectQuery);
    mocks.transaction.mockImplementation(async (callback) => callback(transaction));
    withAuditMock.mockResolvedValue(undefined);

    const formData = new FormData();
    formData.set('nama', 'Tarif Rumah Tangga');
    formData.set('kategoriId', categoryId);
    formData.set('nominal', '25000');
    formData.set('berlakuMulai', '2026-02-01');
    formData.set('berlakuSampai', '');
    formData.set('alasan', 'Penyesuaian tarif berdasarkan evaluasi biaya operasional.');

    await expect(createTarif(formData)).resolves.toEqual({ success: true, id: 'tarif-id' });
    expect(tariffQuery.values).toHaveBeenCalledWith(
      expect.objectContaining({
        kode: 'TRF-0002',
        berlakuMulai: new Date('2026-02-01'),
        berlakuSampai: null,
        diusulkanOleh: 'bendahara-id',
      })
    );
    expect(sequenceQuery.onConflictDoUpdate).toHaveBeenCalledOnce();
    expect(withAuditMock).toHaveBeenCalledOnce();
  });

  it('records the current proposer and clears an earlier decision when resubmitting', async () => {
    const selectQuery = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([
        {
          id: 'tarif-id',
          status: TarifStatus.DITOLAK,
          diusulkanOleh: 'bendahara-id',
          approvedBy: 'ketua-lama',
          approvedAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ]),
    };
    const updateQuery = {
      set: vi.fn().mockReturnThis(),
      where: vi.fn().mockResolvedValue(undefined),
    };
    const transaction = { update: vi.fn().mockReturnValue(updateQuery) };

    sessionMock.mockResolvedValue({
      user: { id: 'ketua-id', role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    mocks.select.mockReturnValue(selectQuery);
    mocks.transaction.mockImplementation(async (callback) => callback(transaction));
    withAuditMock.mockResolvedValue(undefined);

    await expect(submitForApproval('tarif-id')).resolves.toEqual({ success: true });
    expect(updateQuery.set).toHaveBeenCalledWith({
      status: TarifStatus.MENUNGGU_PERSETUJUAN,
      diusulkanOleh: 'ketua-id',
      approvedBy: null,
      approvedAt: null,
    });
  });

  it('does not allow a Ketua to reject their own tariff proposal', async () => {
    const selectQuery = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi
        .fn()
        .mockResolvedValue([
          { id: 'tarif-id', status: TarifStatus.MENUNGGU_PERSETUJUAN, diusulkanOleh: 'ketua-id' },
        ]),
    };
    sessionMock.mockResolvedValue({
      user: { id: 'ketua-id', role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    mocks.select.mockReturnValue(selectQuery);

    const formData = new FormData();
    formData.set('alasan', 'Perlu revisi');

    await expect(rejectTarif('tarif-id', formData)).resolves.toEqual({
      error: 'Pengusul tarif tidak boleh menolak usulannya sendiri.',
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('requires a substantive reason before rejecting a tariff', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'ketua-id', role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    const formData = new FormData();
    formData.set('alasan', 'Tidak');

    await expect(rejectTarif('tarif-id', formData)).resolves.toEqual({
      error: 'Alasan penolakan wajib diisi (5–1000 karakter).',
    });
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it('requires a substantive reason before approving a tariff', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'ketua-id', role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    const formData = new FormData();
    formData.set('alasan', '   ');

    await expect(approveTarif('tarif-id', formData)).resolves.toEqual({
      error: 'Alasan persetujuan wajib diisi (5–1000 karakter).',
    });
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it('does not allow a Ketua to approve their own tariff proposal', async () => {
    const selectQuery = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi
        .fn()
        .mockResolvedValue([
          { id: 'tarif-id', status: TarifStatus.MENUNGGU_PERSETUJUAN, diusulkanOleh: 'ketua-id' },
        ]),
    };
    sessionMock.mockResolvedValue({
      user: { id: 'ketua-id', role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    mocks.select.mockReturnValue(selectQuery);

    const formData = new FormData();
    formData.set('alasan', 'Usulan sesuai hasil rapat pengurus.');

    await expect(approveTarif('tarif-id', formData)).resolves.toEqual({
      error: 'Pengusul tarif tidak boleh menyetujui usulannya sendiri.',
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
