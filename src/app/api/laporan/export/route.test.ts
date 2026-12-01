import { afterEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import { getReports } from '@/server/services/laporan';

import { GET } from './route';

vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/server/services/laporan', () => ({ getReports: vi.fn() }));

const sessionMock = vi.mocked(getServerSession);
const reportsMock = vi.mocked(getReports);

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
});

describe('GET /api/laporan/export (FR-LAP-07)', () => {
  it('menolak ekspor tanpa permission laporan', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.WARGA },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const response = await GET(new Request('http://localhost/api/laporan/export'));

    expect(response.status).toBe(403);
    expect(reportsMock).not.toHaveBeenCalled();
  });

  it('menolak format ekspor yang tidak didukung', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const response = await GET(
      new Request('http://localhost/api/laporan/export?format=html')
    );

    expect(response.status).toBe(400);
    expect(reportsMock).not.toHaveBeenCalled();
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
    expect(reportsMock).toHaveBeenCalledWith({
      periode: '2026-11',
      tanggalMulai: '2026-11-01',
      tanggalSelesai: '2026-11-30',
    });
  });

  it('menghasilkan dokumen PDF', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    reportsMock.mockResolvedValue(emptyReports);

    const response = await GET(
      new Request('http://localhost/api/laporan/export?format=pdf')
    );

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

    const response = await GET(
      new Request('http://localhost/api/laporan/export?format=xlsx')
    );
    const bytes = new Uint8Array(await response.arrayBuffer());

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain(
      'spreadsheetml.sheet'
    );
    expect(response.headers.get('content-disposition')).toContain('.xlsx');
    expect([...bytes.slice(0, 4)]).toEqual([80, 75, 3, 4]);
  });
});
