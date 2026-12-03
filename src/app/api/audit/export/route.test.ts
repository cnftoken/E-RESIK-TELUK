import { afterEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import { listAuditLogs } from '@/server/services/audit';

import { GET } from './route';

vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/server/services/audit', () => ({ listAuditLogs: vi.fn() }));

const sessionMock = vi.mocked(getServerSession);
const auditMock = vi.mocked(listAuditLogs);

afterEach(() => {
  vi.clearAllMocks();
});

describe('GET /api/audit/export (FR-SYS-02)', () => {
  it('menolak ekspor langsung untuk Pelindung yang hanya memiliki izin baca audit', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.PELINDUNG },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const response = await GET(new Request('http://localhost/api/audit/export'));

    expect(response.status).toBe(403);
    expect(auditMock).not.toHaveBeenCalled();
  });

  it('mengizinkan Ketua mengekspor audit sesuai filter dan mengirim CSV', async () => {
    sessionMock.mockResolvedValue({
      user: { role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    auditMock.mockResolvedValue({
      total: 1,
      rows: [
        {
          id: 'audit-1',
          userId: 'user-1',
          userName: 'Petugas, Satu',
          action: '=HYPERLINK("https://example.test")',
          entity: 'pembayaran',
          entityId: 'entity-1',
          ipAddress: '127.0.0.1',
          createdAt: new Date('2026-12-01T00:00:00.000Z'),
        },
      ],
    });

    const response = await GET(
      new Request(
        'http://localhost/api/audit/export?actor=Petugas&action=pembayaran&from=2026-12-01'
      )
    );
    const csv = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/csv');
    expect(response.headers.get('content-disposition')).toContain('audit-log.csv');
    expect(csv).toContain("'=HYPERLINK");
    expect(auditMock).toHaveBeenCalledWith({
      page: 1,
      pageSize: 10000,
      actor: 'Petugas',
      action: 'pembayaran',
      entity: undefined,
      search: undefined,
      from: '2026-12-01',
      to: undefined,
    });
  });
});
