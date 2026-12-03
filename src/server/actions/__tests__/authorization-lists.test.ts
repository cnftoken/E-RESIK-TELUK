import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import { listBukuKasAction } from '@/server/actions/buku-kas-list';
import { listPelangganAction } from '@/server/actions/pelanggan-list';
import { listTagihanAction } from '@/server/actions/tagihan-list';
import { listTunggakanAction } from '@/server/actions/tunggakan-list';
import { listBukuKas } from '@/server/services/buku-kas-list';
import { listPelanggan } from '@/server/services/pelanggan-list';
import { listTagihan } from '@/server/services/tagihan-list';
import { listTunggakan } from '@/server/services/tunggakan-list';

const mocks = vi.hoisted(() => ({
  listBukuKas: vi.fn(),
  listPelanggan: vi.fn(),
  listTagihan: vi.fn(),
  listTunggakan: vi.fn(),
  getWilayahScopeIds: vi.fn(),
  getPelangganIdForUser: vi.fn(),
}));

vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/server/services/buku-kas-list', () => ({ listBukuKas: mocks.listBukuKas }));
vi.mock('@/server/services/wilayah-scope', () => ({
  getWilayahScopeIds: mocks.getWilayahScopeIds,
}));
vi.mock('@/server/services/portal-warga', () => ({
  getPelangganIdForUser: mocks.getPelangganIdForUser,
}));
vi.mock('@/server/services/pelanggan-list', () => ({
  listPelanggan: mocks.listPelanggan,
  listPelangganDropdown: vi.fn(),
}));
vi.mock('@/server/services/tagihan-list', () => ({ listTagihan: mocks.listTagihan }));
vi.mock('@/server/services/tunggakan-list', () => ({ listTunggakan: mocks.listTunggakan }));

const sessionMock = vi.mocked(getServerSession);
const listBukuKasMock = vi.mocked(listBukuKas);
const listPelangganMock = vi.mocked(listPelanggan);
const listTagihanMock = vi.mocked(listTagihan);
const listTunggakanMock = vi.mocked(listTunggakan);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('server-side list authorization', () => {
  it('TC-09: applies the assigned region to customer lists', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.SEKSI_IURAN, wilayahId: 'region-a' },
    } as Awaited<ReturnType<typeof getServerSession>>);
    listPelangganMock.mockResolvedValue({ rows: [], total: 0 });
    mocks.getWilayahScopeIds.mockResolvedValue(['region-a', 'region-a-child']);

    await listPelangganAction({ page: 1, pageSize: 25 });

    expect(listPelangganMock).toHaveBeenCalledWith({
      page: 1,
      pageSize: 25,
      search: undefined,
      status: undefined,
      pelangganId: undefined,
      wilayahIds: ['region-a', 'region-a-child'],
    });
  });

  it('applies the assigned region to operational customer lists', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.SEKSI_OPERASIONAL, wilayahId: 'region-b' },
    } as Awaited<ReturnType<typeof getServerSession>>);
    listPelangganMock.mockResolvedValue({ rows: [], total: 0 });
    mocks.getWilayahScopeIds.mockResolvedValue(['region-b', 'region-b-rt-01']);

    await listPelangganAction({});

    expect(listPelangganMock).toHaveBeenCalledWith({
      pelangganId: undefined,
      page: undefined,
      pageSize: undefined,
      search: undefined,
      status: undefined,
      wilayahIds: ['region-b', 'region-b-rt-01'],
    });
  });

  it('returns no customer data to an unlinked resident account', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'resident-user', role: UserRole.WARGA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    mocks.getPelangganIdForUser.mockResolvedValue(null);

    expect(await listPelangganAction({})).toEqual({ rows: [], total: 0 });
    expect(listPelangganMock).not.toHaveBeenCalled();
  });

  it('limits residents to their own linked customer record', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'resident-user', role: UserRole.WARGA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    mocks.getPelangganIdForUser.mockResolvedValue('customer-own');
    listPelangganMock.mockResolvedValue({ rows: [], total: 1 });

    await listPelangganAction({ page: 1 });

    expect(listPelangganMock).toHaveBeenCalledWith({
      pelangganId: 'customer-own',
      page: 1,
      pageSize: undefined,
      search: undefined,
      status: undefined,
      wilayahIds: undefined,
    });
  });

  it('TC-09: denies fee officers without a region before querying customer data', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.SEKSI_IURAN },
    } as Awaited<ReturnType<typeof getServerSession>>);

    expect(await listPelangganAction({})).toEqual({
      error: 'Wilayah belum ditetapkan untuk akun petugas ini.',
    });
    expect(listPelangganMock).not.toHaveBeenCalled();
  });

  it('TC-09: limits invoice and arrears reads to the fee officer region', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.SEKSI_IURAN, wilayahId: 'region-a' },
    } as Awaited<ReturnType<typeof getServerSession>>);
    listTagihanMock.mockResolvedValue({ rows: [], total: 0, allPeriodes: [] });
    listTunggakanMock.mockResolvedValue({ rows: [], total: 0 });

    await listTagihanAction({});
    await listTunggakanAction({});

    expect(listTagihanMock).toHaveBeenCalledWith({
      page: undefined,
      pageSize: undefined,
      search: undefined,
      status: undefined,
      periode: undefined,
      wilayahId: 'region-a',
    });
    expect(listTunggakanMock).toHaveBeenCalledWith({
      page: undefined,
      pageSize: undefined,
      search: undefined,
      status: undefined,
      wilayahId: 'region-a',
    });
  });

  it('TC-09: denies operational roles invoice and cash-book access', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.SEKSI_OPERASIONAL, wilayahId: 'region-a' },
    } as Awaited<ReturnType<typeof getServerSession>>);

    expect(await listTagihanAction({})).toEqual({ error: 'Tidak berhak mengakses' });
    expect(await listBukuKasAction({})).toEqual({ error: 'Tidak berhak mengakses' });
    expect(listTagihanMock).not.toHaveBeenCalled();
    expect(listBukuKasMock).not.toHaveBeenCalled();
  });
});
