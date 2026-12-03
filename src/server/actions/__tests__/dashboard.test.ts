import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import { getDashboardAction } from '@/server/actions/dashboard';
import {
  getCashDashboardStats,
  getComplaintDashboardStats,
  getDashboardPeriodOptions,
  getDashboardStats,
  getEducationDashboardStats,
  getOperationalDashboardStats,
  getSetoranDashboardStats,
  getWilayahList,
} from '@/server/services/dashboard';

vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/server/services/dashboard', () => ({
  getDashboardPeriodOptions: vi.fn(() => ['2026-06']),
  getDashboardStats: vi.fn(),
  getEducationDashboardStats: vi.fn(),
  getOperationalDashboardStats: vi.fn(),
  getCashDashboardStats: vi.fn(),
  getSetoranDashboardStats: vi.fn(),
  getComplaintDashboardStats: vi.fn(),
  getWilayahList: vi.fn(),
}));

const sessionMock = vi.mocked(getServerSession);
const dashboardStatsMock = vi.mocked(getDashboardStats);
const wilayahListMock = vi.mocked(getWilayahList);
const operationalStatsMock = vi.mocked(getOperationalDashboardStats);
const educationStatsMock = vi.mocked(getEducationDashboardStats);
const cashStatsMock = vi.mocked(getCashDashboardStats);
const setoranStatsMock = vi.mocked(getSetoranDashboardStats);
const complaintStatsMock = vi.mocked(getComplaintDashboardStats);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getDashboardPeriodOptions).mockReturnValue(['2026-06']);
  dashboardStatsMock.mockResolvedValue({} as Awaited<ReturnType<typeof getDashboardStats>>);
  wilayahListMock.mockResolvedValue([]);
  operationalStatsMock.mockResolvedValue(
    {} as Awaited<ReturnType<typeof getOperationalDashboardStats>>
  );
  educationStatsMock.mockResolvedValue(
    {} as Awaited<ReturnType<typeof getEducationDashboardStats>>
  );
  cashStatsMock.mockResolvedValue({
    periode: '2026-06',
    saldoAkhir: 0,
    status: 'DRAFT',
  });
  setoranStatsMock.mockResolvedValue({ pendingCount: 0, differenceCount: 0 });
  complaintStatsMock.mockResolvedValue({ newCount: 0, inProgressCount: 0 });
});

describe('getDashboardAction', () => {
  it('forces field officers to their assigned region', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.SEKSI_OPERASIONAL, wilayahId: 'region-a' },
    } as Awaited<ReturnType<typeof getServerSession>>);

    await getDashboardAction({ periode: '2026-06', wilayahId: 'region-b' });

    expect(wilayahListMock).toHaveBeenCalledWith('region-a');
    expect(dashboardStatsMock).toHaveBeenCalledWith(
      {
        periode: '2026-06',
        wilayahId: 'region-a',
      },
      {
        customers: true,
        bills: false,
        payments: false,
        arrears: false,
        complaints: true,
        deposits: false,
        depositOwnerId: undefined,
      }
    );
    expect(operationalStatsMock).toHaveBeenCalledWith('region-a');
    expect(cashStatsMock).not.toHaveBeenCalled();
    expect(setoranStatsMock).not.toHaveBeenCalled();
    expect(complaintStatsMock).toHaveBeenCalledWith('region-a');
  });

  it('limits Iuran dashboard deposit activity to the signed-in submitter', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'iuran-user', role: UserRole.SEKSI_IURAN, wilayahId: 'region-a' },
    } as Awaited<ReturnType<typeof getServerSession>>);

    await getDashboardAction({ periode: '2026-06' });

    expect(dashboardStatsMock).toHaveBeenCalledWith(
      {
        periode: '2026-06',
        wilayahId: 'region-a',
      },
      {
        customers: true,
        bills: true,
        payments: true,
        arrears: true,
        complaints: true,
        deposits: true,
        depositOwnerId: 'iuran-user',
      }
    );
    expect(setoranStatsMock).not.toHaveBeenCalled();
  });

  it('does not query any regions when a field officer has no assigned region', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.SEKSI_IURAN },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const result = await getDashboardAction({ periode: '2026-06' });

    expect(result).toEqual({ error: 'Wilayah belum ditetapkan untuk akun petugas ini' });
    expect(dashboardStatsMock).not.toHaveBeenCalled();
    expect(wilayahListMock).not.toHaveBeenCalled();
  });

  it('provides cross-module dashboard summaries to Ketua with the selected region filter', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);

    await getDashboardAction({ periode: '2026-06', wilayahId: 'region-c' });

    expect(wilayahListMock).toHaveBeenCalledWith(undefined);
    expect(dashboardStatsMock).toHaveBeenCalledWith(
      {
        periode: '2026-06',
        wilayahId: 'region-c',
      },
      {
        customers: true,
        bills: true,
        payments: true,
        arrears: true,
        complaints: true,
        deposits: true,
        depositOwnerId: undefined,
      }
    );
    expect(operationalStatsMock).toHaveBeenCalledWith('region-c');
    expect(educationStatsMock).toHaveBeenCalledWith();
    expect(cashStatsMock).toHaveBeenCalledWith('2026-06');
    expect(setoranStatsMock).toHaveBeenCalledWith('2026-06', 'region-c');
    expect(complaintStatsMock).toHaveBeenCalledWith('region-c');
  });

  it('provides organization-wide operational summaries to Ketua without a region filter', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);

    await getDashboardAction({ periode: '2026-06' });

    expect(operationalStatsMock).toHaveBeenCalledWith(undefined);
    expect(educationStatsMock).toHaveBeenCalledWith();
    expect(cashStatsMock).toHaveBeenCalledWith('2026-06');
    expect(setoranStatsMock).toHaveBeenCalledWith('2026-06', undefined);
    expect(complaintStatsMock).toHaveBeenCalledWith(undefined);
  });

  it('rejects periods outside the available period options', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const result = await getDashboardAction({ periode: '2025-01' });

    expect(result).toEqual({ error: 'Periode dashboard tidak valid' });
    expect(dashboardStatsMock).not.toHaveBeenCalled();
  });
});
