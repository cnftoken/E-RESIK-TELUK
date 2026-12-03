import { afterEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import { getStorage } from '@/lib/storage';
import { createAuditLog } from '@/server/services/audit';
import { getReportAccessForUser } from '@/server/services/laporan-access';
import { getReportExportJob } from '@/server/services/laporan-export';
import { verifyReportExportDownloadToken } from '@/server/services/laporan-export-links';

import { GET } from './route';

vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/lib/storage', () => ({ getStorage: vi.fn() }));
vi.mock('@/server/services/laporan-export', () => ({ getReportExportJob: vi.fn() }));
vi.mock('@/server/services/audit', () => ({ createAuditLog: vi.fn() }));
vi.mock('@/server/services/laporan-export-links', () => ({
  verifyReportExportDownloadToken: vi.fn(),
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
const reportAccessMock = vi.mocked(getReportAccessForUser);
const storageMock = vi.mocked(getStorage);
const jobMock = vi.mocked(getReportExportJob);
const verifyMock = vi.mocked(verifyReportExportDownloadToken);
const auditMock = vi.mocked(createAuditLog);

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

describe('GET /api/laporan/export/jobs/[id]/download (FR-LAP-07)', () => {
  it('menolak pengguna tanpa permission laporan', async () => {
    sessionMock.mockResolvedValue({
      user: {
        id: 'c0e4b45e-b3a8-4d22-bf8f-98c40f4f0b21',
        role: UserRole.WARGA,
      },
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

    const response = await GET(
      new Request(
        'http://localhost/api/laporan/export/jobs/8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3/download?token=x'
      ),
      { params: Promise.resolve({ id: '8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3' }) }
    );

    expect(response.status).toBe(403);
    expect(jobMock).not.toHaveBeenCalled();
  });

  it('mengirim berkas hanya setelah sesi, pemilik, permission, dan token lolos', async () => {
    sessionMock.mockResolvedValue({
      user: {
        id: 'c0e4b45e-b3a8-4d22-bf8f-98c40f4f0b21',
        role: UserRole.KETUA,
      },
    } as Awaited<ReturnType<typeof getServerSession>>);
    verifyMock.mockReturnValue(true);
    jobMock.mockResolvedValue({
      id: '8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3',
      userId: 'c0e4b45e-b3a8-4d22-bf8f-98c40f4f0b21',
      status: 'completed',
      format: 'csv',
      rowCount: 0,
      storageKey: '/api/files/report-exports/result.csv',
      filename: 'laporan-2026-11.csv',
      contentType: 'text/csv; charset=utf-8',
      expiresAt: new Date(Date.now() + 60_000),
    } as Awaited<ReturnType<typeof getReportExportJob>>);
    storageMock.mockResolvedValue({
      put: vi.fn(),
      get: vi.fn().mockResolvedValue(
        new globalThis.ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('laporan aman'));
            controller.close();
          },
        })
      ),
      delete: vi.fn(),
    });

    const response = await GET(
      new Request(
        'http://localhost/api/laporan/export/jobs/8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3/download?token=signed'
      ),
      { params: Promise.resolve({ id: '8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3' }) }
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('content-disposition')).toContain('laporan-2026-11.csv');
    expect(await response.text()).toBe('laporan aman');
    expect(auditMock).toHaveBeenCalledWith({
      userId: 'c0e4b45e-b3a8-4d22-bf8f-98c40f4f0b21',
      aksi: 'laporan.export.download',
      entitas: 'laporan',
      entitasId: '8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3',
      dataBaru: { format: 'csv', rowCount: 0 },
    });
    expect(verifyMock).toHaveBeenCalledWith(
      '8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3',
      'c0e4b45e-b3a8-4d22-bf8f-98c40f4f0b21',
      'signed'
    );
  });
});
