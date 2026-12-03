import { afterEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import { getReportAccessForUser } from '@/server/services/laporan-access';
import { processReportExportJob } from '@/server/services/laporan-export';

import { POST } from './route';

vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/server/services/laporan-export', () => ({ processReportExportJob: vi.fn() }));
vi.mock('@/server/services/laporan-access', () => ({
  getReportAccessForUser: vi.fn().mockResolvedValue({
    canRead: true,
    scope: 'all',
    wilayahId: null,
    revenue: true,
    arrears: true,
    payments: true,
    customers: true,
    deposits: true,
    collections: true,
    operations: true,
    education: true,
  }),
}));

const sessionMock = vi.mocked(getServerSession);
const reportAccessMock = vi.mocked(getReportAccessForUser);
const processMock = vi.mocked(processReportExportJob);
const jobId = '8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3';
const ownerId = 'c0e4b45e-b3a8-4d22-bf8f-98c40f4f0b21';

afterEach(() => {
  vi.clearAllMocks();
  reportAccessMock.mockResolvedValue({
    canRead: true,
    scope: 'all',
    wilayahId: null,
    revenue: true,
    arrears: true,
    payments: true,
    customers: true,
    deposits: true,
    collections: true,
    operations: true,
    education: true,
  });
});

describe('POST /api/laporan/export/jobs/[id]/process (FR-LAP-07)', () => {
  it('menolak origin yang tidak sama sebelum memproses pekerjaan', async () => {
    sessionMock.mockResolvedValue({
      user: { id: ownerId, role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    const response = await POST(
      new Request(`http://localhost/api/laporan/export/jobs/${jobId}/process`, {
        method: 'POST',
        headers: { Origin: 'https://attacker.example.test' },
      }),
      { params: Promise.resolve({ id: jobId }) }
    );

    expect(response.status).toBe(403);
    expect(processMock).not.toHaveBeenCalled();
  });

  it('menolak warga yang tidak memiliki permission laporan', async () => {
    sessionMock.mockResolvedValue({
      user: { id: ownerId, role: UserRole.WARGA },
    } as Awaited<ReturnType<typeof getServerSession>>);

    reportAccessMock.mockResolvedValue({
      canRead: false,
      scope: 'all',
      wilayahId: null,
      revenue: false,
      arrears: false,
      payments: false,
      customers: false,
      deposits: false,
      collections: false,
      operations: false,
      education: false,
    });

    const response = await POST(
      new Request(`http://localhost/api/laporan/export/jobs/${jobId}/process`, {
        method: 'POST',
        headers: { Origin: 'http://localhost' },
      }),
      { params: Promise.resolve({ id: jobId }) }
    );

    expect(response.status).toBe(403);
    expect(processMock).not.toHaveBeenCalled();
  });

  it('memproses pekerjaan milik pengguna yang berhak dan hanya mengembalikan metadata aman', async () => {
    sessionMock.mockResolvedValue({
      user: { id: ownerId, role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    processMock.mockResolvedValue({
      id: jobId,
      status: 'completed',
    });

    const response = await POST(
      new Request(`http://localhost/api/laporan/export/jobs/${jobId}/process`, {
        method: 'POST',
        headers: { Origin: 'http://localhost' },
      }),
      { params: Promise.resolve({ id: jobId }) }
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: jobId,
      status: 'completed',
    });
    expect(processMock).toHaveBeenCalledWith(jobId, ownerId);
  });
});
