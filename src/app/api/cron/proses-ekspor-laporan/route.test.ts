import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  cleanupExpiredReportExports,
  processQueuedReportExports,
} from '@/server/services/laporan-export';

import { GET } from './route';

vi.mock('@/env', () => ({ env: { CRON_SECRET: 'test-cron-secret-value-1234567890' } }));
vi.mock('@/server/services/laporan-export', () => ({
  cleanupExpiredReportExports: vi.fn(),
  processQueuedReportExports: vi.fn(),
}));

const processMock = vi.mocked(processQueuedReportExports);
const cleanupMock = vi.mocked(cleanupExpiredReportExports);

afterEach(() => vi.clearAllMocks());

describe('GET /api/cron/proses-ekspor-laporan (FR-LAP-07)', () => {
  it('menolak permintaan tanpa CRON_SECRET', async () => {
    const response = await GET(new Request('http://localhost/api/cron/proses-ekspor-laporan'));

    expect(response.status).toBe(401);
    expect(processMock).not.toHaveBeenCalled();
    expect(cleanupMock).not.toHaveBeenCalled();
  });

  it('memproses antrean dan membersihkan berkas kedaluwarsa dengan autentikasi cron', async () => {
    processMock.mockResolvedValue({ processed: 2, results: [] });
    cleanupMock.mockResolvedValue(3);

    const response = await GET(
      new Request('http://localhost/api/cron/proses-ekspor-laporan', {
        headers: { Authorization: 'Bearer test-cron-secret-value-1234567890' },
      })
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      processed: 2,
      results: [],
      expiredFilesRemoved: 3,
    });
    expect(processMock).toHaveBeenCalledWith(2);
    expect(cleanupMock).toHaveBeenCalledOnce();
  });
});
