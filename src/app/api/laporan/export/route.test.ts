import { afterEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import { countReportRows, getReports } from '@/server/services/laporan';
import { getReportAccessForUser } from '@/server/services/laporan-access';
import { createReportExportJob } from '@/server/services/laporan-export';
import { consumeReportExportRateLimit } from '@/server/services/report-export-rate-limit';

import { GET, POST } from './route';

vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/server/services/laporan', () => ({
  getReports: vi.fn(),
  countReportRows: vi.fn(),
}));
vi.mock('@/server/services/laporan-export', () => ({ createReportExportJob: vi.fn() }));
vi.mock('@/server/services/report-export-rate-limit', () => ({
  consumeReportExportRateLimit: vi.fn(),
}));
vi.mock('@/server/services/audit', () => ({ createAuditLog: vi.fn() }));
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
const reportsMock = vi.mocked(getReports);
const countRowsMock = vi.mocked(countReportRows);
const createJobMock = vi.mocked(createReportExportJob);
const rateLimitMock = vi.mocked(consumeReportExportRateLimit);
const reportAccessMock = vi.mocked(getReportAccessForUser);

const emptyReports = {
  revenue: [],
  arrears: [],
  payments: [],
  monthlyPayments: [],
  customers: [],
  deposits: [],
  collections: [],
  operations: [],
  education: [],
} as unknown as Awaited<ReturnType<typeof getReports>>;

afterEach(() => {
  vi.clearAllMocks();
  countRowsMock.mockResolvedValue(2);
  rateLimitMock.mockResolvedValue({ allowed: true, retryAfterMs: 0 });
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

describe('GET /api/laporan/export (FR-LAP-07)', () => {
  it('menolak sesi lama jika akses laporan sudah dicabut atau akun dinonaktifkan', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'd1c4a0f2-7c9a-4a17-b64c-81c4f4ed9a01', role: UserRole.KETUA },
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

    const response = await GET(new Request('http://localhost/api/laporan/export'));

    expect(response.status).toBe(403);
    expect(countRowsMock).not.toHaveBeenCalled();
  });

  it('FR-LAP-07: membatasi permintaan ekspor kedua dalam jendela 15 menit', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'd1c4a0f2-7c9a-4a17-b64c-81c4f4ed9a01', role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    rateLimitMock.mockResolvedValue({ allowed: false, retryAfterMs: 900_000 });

    const response = await GET(new Request('http://localhost/api/laporan/export'));

    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('900');
    expect(await response.json()).toMatchObject({ retryAfterMs: 900_000 });
    expect(countRowsMock).not.toHaveBeenCalled();
    expect(reportsMock).not.toHaveBeenCalled();
  });

  it('menolak ekspor tanpa permission laporan', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.WARGA },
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

    const response = await GET(new Request('http://localhost/api/laporan/export'));

    expect(response.status).toBe(403);
    expect(reportsMock).not.toHaveBeenCalled();
  });

  it('menolak format ekspor yang tidak didukung', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const response = await GET(new Request('http://localhost/api/laporan/export?format=html'));

    expect(response.status).toBe(400);
    expect(reportsMock).not.toHaveBeenCalled();
  });

  it('FR-LAP-07: membatasi permintaan ekspor POST dengan HTTP 429', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'd1c4a0f2-7c9a-4a17-b64c-81c4f4ed9a01', role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    rateLimitMock.mockResolvedValue({ allowed: false, retryAfterMs: 420_000 });

    const response = await POST(
      new Request('http://localhost/api/laporan/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' },
        body: JSON.stringify({
          format: 'csv',
          periode: '2026-11',
          tanggalMulai: '2026-11-01',
          tanggalSelesai: '2026-11-30',
        }),
      })
    );

    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('420');
    expect(countRowsMock).not.toHaveBeenCalled();
    expect(createJobMock).not.toHaveBeenCalled();
  });

  it('FR-LAP-07: mengantrekan ekspor lebih dari 10.000 baris', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'd1c4a0f2-7c9a-4a17-b64c-81c4f4ed9a01', role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    countRowsMock.mockResolvedValue(10_001);
    createJobMock.mockResolvedValue({
      id: 'e5c6c7c9-cf3d-4d95-8e5e-2b2df7c30d7e',
      status: 'queued',
      requestedAt: new Date('2026-12-01T00:00:00.000Z'),
    } as Awaited<ReturnType<typeof createReportExportJob>>);

    const response = await POST(
      new Request('http://localhost/api/laporan/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' },
        body: JSON.stringify({
          format: 'csv',
          periode: '2026-11',
          tanggalMulai: '2026-11-01',
          tanggalSelesai: '2026-11-30',
        }),
      })
    );

    expect(response.status).toBe(202);
    expect(await response.json()).toMatchObject({
      jobId: 'e5c6c7c9-cf3d-4d95-8e5e-2b2df7c30d7e',
      status: 'queued',
      rowCount: 10_001,
    });
    expect(createJobMock).toHaveBeenCalledWith({
      userId: 'd1c4a0f2-7c9a-4a17-b64c-81c4f4ed9a01',
      format: 'csv',
      rowCount: 10_001,
      filters: {
        periode: '2026-11',
        tanggalMulai: '2026-11-01',
        tanggalSelesai: '2026-11-30',
      },
    });
    expect(reportsMock).not.toHaveBeenCalled();
  });

  it('FR-LAP-07: menolak rentang tanggal kalender yang tidak valid', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'd1c4a0f2-7c9a-4a17-b64c-81c4f4ed9a01', role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const response = await POST(
      new Request('http://localhost/api/laporan/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' },
        body: JSON.stringify({
          format: 'csv',
          periode: '2026-11',
          tanggalMulai: '2026-11-31',
          tanggalSelesai: '2026-11-30',
        }),
      })
    );

    expect(response.status).toBe(400);
    expect(countRowsMock).not.toHaveBeenCalled();
  });

  it('menghasilkan CSV dengan rentang laporan yang diminta', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    reportsMock.mockResolvedValue(emptyReports);

    const response = await GET(
      new Request(
        'http://localhost/api/laporan/export?format=csv&periode=2026-11&tanggalMulai=2026-11-01&tanggalSelesai=2026-11-30'
      )
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/csv');
    expect(response.headers.get('content-disposition')).toContain('laporan-2026-11.csv');
    expect(await response.text()).toContain('FR-LAP-06 Pengangkutan');
    expect(reportsMock).toHaveBeenCalledWith(
      {
        periode: '2026-11',
        tanggalMulai: '2026-11-01',
        tanggalSelesai: '2026-11-30',
      },
      expect.objectContaining({ scope: 'all', revenue: true, operations: true })
    );
  });

  it('menghasilkan dokumen PDF', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    reportsMock.mockResolvedValue(emptyReports);

    const response = await GET(new Request('http://localhost/api/laporan/export?format=pdf'));

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/pdf');
    expect(response.headers.get('content-disposition')).toContain('.pdf');
    expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(100);
  });

  it('menghasilkan workbook XLSX yang valid sebagai arsip ZIP', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    reportsMock.mockResolvedValue(emptyReports);

    const response = await GET(new Request('http://localhost/api/laporan/export?format=xlsx'));
    const bytes = new Uint8Array(await response.arrayBuffer());

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('spreadsheetml.sheet');
    expect(response.headers.get('content-disposition')).toContain('.xlsx');
    expect([...bytes.slice(0, 4)]).toEqual([80, 75, 3, 4]);
  });
});
