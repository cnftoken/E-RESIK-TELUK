import { describe, expect, it, vi } from 'vitest';

import {
  createReportExportDownloadToken,
  verifyReportExportDownloadToken,
} from '@/server/services/laporan-export-links';

vi.mock('@/env', () => ({
  getEnv: () => ({ BETTER_AUTH_SECRET: 'report-export-test-secret-'.padEnd(32, 'x') }),
}));

describe('report export download tokens (FR-LAP-07)', () => {
  it('accepts a signed token bound to its job and owner before expiry', () => {
    const expiresAt = new Date('2026-12-02T00:00:00.000Z');
    const token = createReportExportDownloadToken(
      '8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3',
      'c0e4b45e-b3a8-4d22-bf8f-98c40f4f0b21',
      expiresAt
    );

    expect(
      verifyReportExportDownloadToken(
        '8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3',
        'c0e4b45e-b3a8-4d22-bf8f-98c40f4f0b21',
        token,
        new Date('2026-12-01T12:00:00.000Z').getTime()
      )
    ).toBe(true);
  });

  it('rejects a token used by another user or for another job', () => {
    const token = createReportExportDownloadToken(
      '8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3',
      'c0e4b45e-b3a8-4d22-bf8f-98c40f4f0b21',
      new Date('2026-12-02T00:00:00.000Z')
    );

    expect(
      verifyReportExportDownloadToken(
        '8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3',
        'a1e4b45e-b3a8-4d22-bf8f-98c40f4f0b21',
        token,
        new Date('2026-12-01T12:00:00.000Z').getTime()
      )
    ).toBe(false);
    expect(
      verifyReportExportDownloadToken(
        'a1b2c3d4-21f4-4c9f-b2d0-8f74c1e7e5e3',
        'c0e4b45e-b3a8-4d22-bf8f-98c40f4f0b21',
        token,
        new Date('2026-12-01T12:00:00.000Z').getTime()
      )
    ).toBe(false);
  });

  it('rejects expired and tampered tokens', () => {
    const token = createReportExportDownloadToken(
      '8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3',
      'c0e4b45e-b3a8-4d22-bf8f-98c40f4f0b21',
      new Date('2026-12-02T00:00:00.000Z')
    );

    expect(
      verifyReportExportDownloadToken(
        '8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3',
        'c0e4b45e-b3a8-4d22-bf8f-98c40f4f0b21',
        token,
        new Date('2026-12-03T00:00:00.000Z').getTime()
      )
    ).toBe(false);
    expect(
      verifyReportExportDownloadToken(
        '8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3',
        'c0e4b45e-b3a8-4d22-bf8f-98c40f4f0b21',
        `${token}tampered`,
        new Date('2026-12-01T12:00:00.000Z').getTime()
      )
    ).toBe(false);
  });
});
