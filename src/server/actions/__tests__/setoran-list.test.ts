import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import { listSetoranAction } from '@/server/actions/setoran-list';
import { listSetoran } from '@/server/services/setoran-list';

vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/server/services/setoran-list', () => ({ listSetoran: vi.fn() }));

const sessionMock = vi.mocked(getServerSession);
const listSetoranMock = vi.mocked(listSetoran);

beforeEach(() => {
  vi.clearAllMocks();
  listSetoranMock.mockResolvedValue({
    rows: [],
    total: 0,
    periodeOptions: [],
    petugasOptions: [],
  });
});

describe('listSetoranAction filters', () => {
  it('rejects impossible calendar dates before querying setoran', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'bendahara-id', role: UserRole.BENDAHARA },
    } as Awaited<ReturnType<typeof getServerSession>>);

    await expect(
      listSetoranAction({ tanggalDari: '2026-02-31' })
    ).resolves.toEqual({ error: 'Rentang tanggal setoran tidak valid.' });
    expect(listSetoranMock).not.toHaveBeenCalled();
  });

  it('passes date and staff filters for authorized finance users', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'bendahara-id', role: UserRole.BENDAHARA },
    } as Awaited<ReturnType<typeof getServerSession>>);

    await listSetoranAction({
      tanggalDari: '2026-12-01',
      tanggalSampai: '2026-12-31',
      filterPetugasId: '123e4567-e89b-42d3-a456-426614174000',
    });

    expect(listSetoranMock).toHaveBeenCalledWith(
      expect.objectContaining({
        tanggalDari: '2026-12-01',
        tanggalSampai: '2026-12-31',
        filterPetugasId: '123e4567-e89b-42d3-a456-426614174000',
      })
    );
  });

  it('keeps the field officer owner scope when a different staff filter is supplied', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'petugas-id', role: UserRole.SEKSI_IURAN },
    } as Awaited<ReturnType<typeof getServerSession>>);

    await listSetoranAction({
      filterPetugasId: '123e4567-e89b-42d3-a456-426614174000',
    });

    expect(listSetoranMock).toHaveBeenCalledWith(
      expect.objectContaining({
        petugasId: 'petugas-id',
        filterPetugasId: undefined,
      })
    );
  });
});
