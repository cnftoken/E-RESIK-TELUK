import { describe, expect, it } from 'vitest';

import {
  DEFAULT_PENGATURAN,
  parsePengaturan,
  validatePengaturan,
} from '@/server/services/pengaturan';

describe('FR-SYS-01 pengaturan validation', () => {
  it('uses PRD defaults for due date, penalties, and approval threshold', () => {
    expect(DEFAULT_PENGATURAN.tanggalJatuhTempo).toBe(10);
    expect(DEFAULT_PENGATURAN.dendaAktif).toBe(false);
    expect(DEFAULT_PENGATURAN.ambangPersetujuanPembatalan).toBe('500000');
  });

  it('merges partial persisted values with defaults', () => {
    expect(parsePengaturan(JSON.stringify({ tanggalJatuhTempo: 15 }))).toMatchObject({
      tanggalJatuhTempo: 15,
      dendaAktif: false,
      ambangPersetujuanPembatalan: '500000',
    });
  });

  it('rejects active penalties without a valid maximum', () => {
    const result = validatePengaturan({
      ...DEFAULT_PENGATURAN,
      dendaAktif: true,
      dendaPerPeriode: '10000',
      dendaMaksimum: '5000',
    });
    expect(result.success).toBe(false);
  });

  it('falls back safely for malformed stored JSON', () => {
    expect(parsePengaturan('{invalid')).toEqual(DEFAULT_PENGATURAN);
  });
});
