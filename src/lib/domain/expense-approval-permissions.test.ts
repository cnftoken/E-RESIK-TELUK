import { describe, expect, it } from 'vitest';

import {
  BATAS_PERSETUJUAN_PENGELUARAN,
  hasPermission,
  Permission,
  UserRole,
} from '@/lib/domain';

describe('expense approval permissions', () => {
  it('requires approval at exactly Rp100,000 and above', () => {
    expect(BATAS_PERSETUJUAN_PENGELUARAN).toBe(100_000n);
  });

  it('grants approval queue and decision permissions only to the chair', () => {
    expect(hasPermission(UserRole.KETUA, Permission.PERSETUJUAN_BACA)).toBe(true);
    expect(hasPermission(UserRole.KETUA, Permission.PENGELUARAN_SETUJUI)).toBe(true);
    expect(hasPermission(UserRole.KETUA, Permission.LAPORAN_PENGESAHKAN)).toBe(true);
    expect(hasPermission(UserRole.BENDAHARA, Permission.LAPORAN_AJUKAN_PENGESAHAN)).toBe(true);
    expect(hasPermission(UserRole.BENDAHARA, Permission.PERSETUJUAN_BACA)).toBe(false);
    expect(hasPermission(UserRole.BENDAHARA, Permission.PENGELUARAN_SETUJUI)).toBe(false);
    expect(hasPermission(UserRole.BENDAHARA, Permission.LAPORAN_PENGESAHKAN)).toBe(false);
    expect(hasPermission(UserRole.KETUA, Permission.LAPORAN_AJUKAN_PENGESAHAN)).toBe(false);
    expect(hasPermission(UserRole.SEKRETARIS, Permission.PENGELUARAN_SETUJUI)).toBe(false);
  });
});
