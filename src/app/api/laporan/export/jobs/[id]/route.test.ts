import { afterEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import { cleanupExpiredReportExports, getReportExportJob } from '@/server/services/laporan-export';
import { createReportExportDownloadToken } from '@/server/services/laporan-export-links';

import { GET } from './route';

vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/server/services/laporan-export', () => ({
  cleanupExpiredReportExports: vi.fn(),
  getReportExportJob: vi.fn(),
}));
vi.mock('@/server/services/laporan-export-links', () => ({
  createReportExportDownloadToken: vi.fn(),
}));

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
const jobMock = vi.mocked(getReportExportJob);
const cleanupMock = vi.mocked(cleanupExpiredReportExports);
const tokenMock = vi.mocked(createReportExportDownloadToken);
const jobId = '8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3';
const userId = 'c0e4b45e-b3a8-4d22-bf8f-98c40f4f0b21';

afterEach(() => vi.clearAllMocks());

describe('GET /api/laporan/export/jobs/[id] (FR-LAP-07)', () => {
  it('does not reveal a job that does not belong to the current user', async () => {
    sessionMock.mockResolvedValue({
      user: { id: userId, role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    jobMock.mockResolvedValue(null as never);

    const response = await GET(new Request(`http://localhost/api/laporan/export/jobs/${jobId}`), {
      params: Promise.resolve({ id: jobId }),
    });

    expect(response.status).toBe(404);
    expect(jobMock).toHaveBeenCalledWith(jobId, userId);
  });

  it('returns a signed link only for the owner while the export is valid', async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    sessionMock.mockResolvedValue({
      user: { id: userId, role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    jobMock.mockResolvedValue({
      id: jobId,
      userId,
      status: 'completed',
      format: 'csv',
      filename: 'laporan-2026-11.csv',
      rowCount: 10_001,
      storageKey: 'private-location',
      requestedAt: new Date(),
      completedAt: new Date(),
      expiresAt,
    } as Awaited<ReturnType<typeof getReportExportJob>>);
    tokenMock.mockReturnValue('expiry.signature');

    const response = await GET(new Request(`http://localhost/api/laporan/export/jobs/${jobId}`), {
      params: Promise.resolve({ id: jobId }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: 'completed',
      filename: 'laporan-2026-11.csv',
      downloadUrl: `/api/laporan/export/jobs/${jobId}/download?token=expiry.signature`,
    });
  });

  it('marks expired links and triggers private file cleanup', async () => {
    sessionMock.mockResolvedValue({
      user: { id: userId, role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    jobMock.mockResolvedValue({
      id: jobId,
      userId,
      status: 'completed',
      format: 'csv',
      rowCount: 10_001,
      storageKey: 'private-location',
      expiresAt: new Date(Date.now() - 60_000),
    } as Awaited<ReturnType<typeof getReportExportJob>>);
    cleanupMock.mockResolvedValue(1);

    const response = await GET(new Request(`http://localhost/api/laporan/export/jobs/${jobId}`), {
      params: Promise.resolve({ id: jobId }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'expired', downloadUrl: null });
    expect(cleanupMock).toHaveBeenCalledOnce();
    expect(tokenMock).not.toHaveBeenCalled();
  });
});
