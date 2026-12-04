import { describe, expect, it } from 'vitest';

import { hasPermission, Permission, UserRole } from '@/lib/domain';

describe('expense approval permissions', () => {
  it('grants approval queue and decision permissions only to the chair', () => {
    expect(hasPermission(UserRole.KETUA, Permission.PERSETUJUAN_BACA)).toBe(true);
    expect(hasPermission(UserRole.KETUA, Permission.PENGELUARAN_SETUJUI)).toBe(true);
    expect(hasPermission(UserRole.BENDAHARA, Permission.PERSETUJUAN_BACA)).toBe(false);
    expect(hasPermission(UserRole.BENDAHARA, Permission.PENGELUARAN_SETUJUI)).toBe(false);
    expect(hasPermission(UserRole.SEKRETARIS, Permission.PENGELUARAN_SETUJUI)).toBe(false);
  });
});
