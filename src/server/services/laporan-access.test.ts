import { describe, expect, it } from 'vitest';

import { UserRole } from '@/lib/domain';
import { buildReportAccess } from '@/server/services/laporan-access';

describe('buildReportAccess', () => {
  it('membatasi Seksi Iuran pada wilayah penugasannya dan modul keuangan yang diizinkan', () => {
    const access = buildReportAccess({
      role: UserRole.SEKSI_IURAN,
      wilayahId: 'wilayah-iuran',
    });

    expect(access).toMatchObject({
      scope: 'wilayah',
      wilayahId: 'wilayah-iuran',
      revenue: true,
      arrears: true,
      payments: true,
      customers: true,
      deposits: true,
      collections: true,
      operations: false,
      education: false,
    });
  });

  it('menolak seluruh data wilayah untuk petugas lapangan tanpa penugasan wilayah', () => {
    const access = buildReportAccess({ role: UserRole.SEKSI_OPERASIONAL });

    expect(access.scope).toBe('none');
    expect(access.wilayahId).toBeNull();
    expect(access.customers).toBe(true);
    expect(access.operations).toBe(true);
  });

  it('membatasi Seksi Operasional pada pelanggan dan pengangkutan wilayahnya', () => {
    const access = buildReportAccess({
      role: UserRole.SEKSI_OPERASIONAL,
      wilayahId: 'wilayah-operasional',
    });

    expect(access).toMatchObject({
      scope: 'wilayah',
      wilayahId: 'wilayah-operasional',
      customers: true,
      operations: true,
      revenue: false,
      arrears: false,
      payments: false,
      deposits: false,
      collections: false,
      education: false,
    });
  });

  it('tidak memberikan akses laporan modul yang tidak dimiliki Pelindung', () => {
    const access = buildReportAccess({ role: UserRole.PELINDUNG });

    expect(access.scope).toBe('all');
    expect(access).toMatchObject({
      revenue: true,
      arrears: true,
      payments: true,
      customers: true,
      deposits: false,
      collections: true,
      operations: false,
      education: false,
    });
  });

  it('memberi akses baca setoran kepada Sekretaris tanpa membuka laporan setoran', () => {
    const access = buildReportAccess({ role: UserRole.SEKRETARIS });

    expect(access.canRead).toBe(true);
    expect(access.customers).toBe(true);
    expect(access.deposits).toBe(false);
    expect(access.operations).toBe(false);
    expect(access.education).toBe(false);
  });

  it('tidak memberi akses laporan kepada warga meskipun warga memiliki akses profil pelanggan', () => {
    const access = buildReportAccess({ role: UserRole.WARGA });

    expect(access.canRead).toBe(false);
    expect(access.customers).toBe(false);
    expect(access.payments).toBe(false);
  });

  it('menolak akses untuk role yang tidak dikenal', () => {
    const access = buildReportAccess({ role: 'role_tidak_dikenal' });

    expect(Object.values(access).filter((value) => value === true)).toHaveLength(0);
    expect(access.scope).toBe('all');
  });
});
