import { describe, expect, it } from 'vitest';

import {
  ALL_PERMISSIONS,
  canInviteRole,
  canManageUserRole,
  ALL_ROLES,
  Permission,
  ROLE_PERMISSIONS,
  UserRole,
  getPermissions,
  hasPermission,
  hasAnyPermission,
} from '@/lib/domain';

// Matriks hak akses role yang disepakati dan didokumentasikan.
// Setiap sel (peran x permission) diuji eksplisit, termasuk yang ditolak.
const EXPECTED: Record<UserRole, Permission[]> = {
  [UserRole.PELINDUNG]: [
    Permission.DASHBOARD_BACA,
    Permission.PELANGGAN_BACA,
    Permission.TARIFF_BACA,
    Permission.PEMBAYARAN_BACA,
    Permission.TAGIHAN_BACA,
    Permission.TUNGGAKAN_BACA,
    Permission.SETORAN_BACA,
    Permission.KAS_BACA,
    Permission.LAPORAN_BACA,
    Permission.AUDIT_BACA,
  ],
  [UserRole.KETUA]: [
    Permission.DASHBOARD_BACA,
    Permission.PELANGGAN_BACA,
    Permission.PELANGGAN_UBAH,
    Permission.TARIFF_BACA,
    Permission.TARIFF_USUL,
    Permission.TARIFF_SETUJUI,
    Permission.PEMBAYARAN_BACA,
    Permission.PEMBAYARAN_CATAT,
    Permission.TAGIHAN_BACA,
    Permission.TAGIHAN_GENERATE,
    Permission.TAGIHAN_TERBITKAN,
    Permission.TAGIHAN_SETUJUI_BATAL,
    Permission.TUNGGAKAN_BACA,
    Permission.SETORAN_BACA,
    Permission.TUNGGAKAN_BATALKAN,
    Permission.TUNGGAKAN_PROSES,
    Permission.SETORAN_AJUHKAN,
    Permission.SETORAN_VERIFIKASI,
    Permission.KAS_BACA,
    Permission.KEUANGAN_DETAIL_BACA,
    Permission.PERSETUJUAN_BACA,
    Permission.PENGELUARAN_SETUJUI,
    Permission.WILAYAH_KELOLA,
    Permission.PERIODE_BUKA,
    Permission.OPERASIONAL_TULIS,
    Permission.PENYULUHAN_TULIS,
    Permission.KELUAHAN_PROSES,
    Permission.PENGUMUMAN_TULIS,
    Permission.PENGGUNA_KELOLA,
    Permission.PENGATURAN_UBAH,
    Permission.LAPORAN_BACA,
    Permission.LAPORAN_PENGESAHKAN,
    Permission.AUDIT_BACA,
    Permission.AUDIT_EKSPOR,
    Permission.PEMBAYARAN_SETUJUI_BATAL,
  ],
  [UserRole.SEKRETARIS]: [
    Permission.DASHBOARD_BACA,
    Permission.PELANGGAN_BACA,
    Permission.TARIFF_BACA,
    Permission.PEMBAYARAN_BACA,
    Permission.TAGIHAN_BACA,
    Permission.TUNGGAKAN_BACA,
    Permission.SETORAN_BACA,
    Permission.KAS_BACA,
    Permission.PELANGGAN_UBAH,
    Permission.WILAYAH_KELOLA,
    Permission.KELUHAN_UMUM_PROSES,
    Permission.PENGUMUMAN_TULIS,
    Permission.PENGGUNA_KELOLA,
    Permission.PENGATURAN_ADMIN_UBAH,
    Permission.LAPORAN_BACA,
  ],
  [UserRole.BENDAHARA]: [
    Permission.DASHBOARD_BACA,
    Permission.PELANGGAN_BACA,
    Permission.TARIFF_BACA,
    Permission.PEMBAYARAN_BACA,
    Permission.TAGIHAN_BACA,
    Permission.TUNGGAKAN_BACA,
    Permission.SETORAN_BACA,
    Permission.TARIFF_USUL,
    Permission.PEMBAYARAN_AJUKAN_BATAL,
    Permission.SETORAN_VERIFIKASI,
    Permission.KAS_TULIS,
    Permission.KAS_BACA,
    Permission.KEUANGAN_BACA,
    Permission.KEUANGAN_TULIS,
    Permission.PERIODE_TUTUP,
    Permission.PENGATURAN_KEUANGAN_UBAH,
    Permission.LAPORAN_BACA,
    Permission.LAPORAN_AJUKAN_PENGESAHAN,
  ],
  [UserRole.SEKSI_IURAN]: [
    Permission.DASHBOARD_BACA,
    Permission.PELANGGAN_BACA,
    Permission.TARIFF_BACA,
    Permission.PEMBAYARAN_BACA,
    Permission.TAGIHAN_BACA,
    Permission.TUNGGAKAN_BACA,
    Permission.TUNGGAKAN_PROSES,
    Permission.SETORAN_BACA,
    Permission.TAGIHAN_GENERATE,
    Permission.TAGIHAN_AJUKAN_BATAL,
    Permission.PEMBAYARAN_CATAT,
    Permission.PEMBAYARAN_AJUKAN_BATAL,
    Permission.SETORAN_AJUHKAN,
    Permission.KELUHAN_IURAN_PROSES,
    Permission.LAPORAN_BACA,
  ],
  [UserRole.SEKSI_OPERASIONAL]: [
    Permission.DASHBOARD_BACA,
    Permission.PELANGGAN_BACA,
    Permission.OPERASIONAL_TULIS,
    Permission.KELUHAN_OPERASIONAL_PROSES,
    Permission.LAPORAN_BACA,
  ],
  [UserRole.SEKSI_PENYULUHAN]: [
    Permission.DASHBOARD_BACA,
    Permission.PELANGGAN_BACA,
    Permission.PENYULUHAN_TULIS,
    Permission.PENGUMUMAN_TULIS,
    Permission.LAPORAN_BACA,
  ],
  [UserRole.WARGA]: [Permission.PELANGGAN_BACA],
};

describe('RBAC matrix (PRD 4.2 / Lampiran B)', () => {
  it('covers all eight roles and every permission code', () => {
    expect(ALL_ROLES).toHaveLength(8);
    for (const role of ALL_ROLES) {
      expect(EXPECTED[role]).toBeDefined();
    }
  });

  for (const role of ALL_ROLES) {
    it(`role ${role}: allows exactly the matrix permissions and denies the rest`, () => {
      const allowed = new Set(EXPECTED[role]);
      for (const permission of ALL_PERMISSIONS) {
        const expected = allowed.has(permission);
        expect(
          hasPermission(role, permission),
          `${role} -> ${permission} expected ${expected}`
        ).toBe(expected);
      }
      expect(getPermissions(role).sort()).toEqual([...allowed].sort());
      expect(ROLE_PERMISSIONS[role].sort()).toEqual([...allowed].sort());
    });
  }

  it('supports module access when a role has any relevant read or workflow permission', () => {
    expect(
      hasAnyPermission(UserRole.PELINDUNG, [Permission.TAGIHAN_BACA, Permission.TAGIHAN_GENERATE])
    ).toBe(true);
    expect(
      hasAnyPermission(UserRole.BENDAHARA, [
        Permission.SETORAN_AJUHKAN,
        Permission.SETORAN_VERIFIKASI,
      ])
    ).toBe(true);
    expect(hasAnyPermission(UserRole.SEKRETARIS, [Permission.SETORAN_BACA])).toBe(true);
    expect(
      hasAnyPermission(UserRole.SEKRETARIS, [
        Permission.SETORAN_AJUHKAN,
        Permission.SETORAN_VERIFIKASI,
      ])
    ).toBe(false);
    expect(hasAnyPermission('tidak_ada' as UserRole, [Permission.DASHBOARD_BACA])).toBe(false);
  });

  it('separates complaint handling by category', () => {
    expect(hasPermission(UserRole.KETUA, Permission.KELUAHAN_PROSES)).toBe(true);
    expect(hasPermission(UserRole.SEKRETARIS, Permission.KELUHAN_UMUM_PROSES)).toBe(true);
    expect(hasPermission(UserRole.SEKRETARIS, Permission.KELUHAN_IURAN_PROSES)).toBe(false);
    expect(hasPermission(UserRole.SEKRETARIS, Permission.KELUHAN_OPERASIONAL_PROSES)).toBe(false);
    expect(hasPermission(UserRole.SEKSI_IURAN, Permission.KELUHAN_IURAN_PROSES)).toBe(true);
    expect(hasPermission(UserRole.SEKSI_IURAN, Permission.KELUHAN_OPERASIONAL_PROSES)).toBe(false);
    expect(hasPermission(UserRole.SEKSI_OPERASIONAL, Permission.KELUHAN_OPERASIONAL_PROSES)).toBe(
      true
    );
    expect(hasPermission(UserRole.SEKSI_OPERASIONAL, Permission.KELUHAN_IURAN_PROSES)).toBe(false);
  });

  it('limits arrears follow-up to Ketua and Seksi Iuran', () => {
    expect(hasPermission(UserRole.KETUA, Permission.TUNGGAKAN_PROSES)).toBe(true);
    expect(hasPermission(UserRole.SEKSI_IURAN, Permission.TUNGGAKAN_PROSES)).toBe(true);
    expect(hasPermission(UserRole.BENDAHARA, Permission.TUNGGAKAN_PROSES)).toBe(false);
    expect(hasPermission(UserRole.SEKRETARIS, Permission.TUNGGAKAN_PROSES)).toBe(false);
    expect(hasPermission(UserRole.SEKSI_OPERASIONAL, Permission.TUNGGAKAN_PROSES)).toBe(false);
  });

  it('restricts audit access to Ketua and Pelindung', () => {
    expect(hasPermission(UserRole.KETUA, Permission.AUDIT_BACA)).toBe(true);
    expect(hasPermission(UserRole.KETUA, Permission.AUDIT_EKSPOR)).toBe(true);
    expect(hasPermission(UserRole.PELINDUNG, Permission.AUDIT_BACA)).toBe(true);
    expect(hasPermission(UserRole.PELINDUNG, Permission.AUDIT_EKSPOR)).toBe(false);
    expect(hasPermission(UserRole.BENDAHARA, Permission.AUDIT_BACA)).toBe(false);
    expect(hasPermission(UserRole.SEKRETARIS, Permission.AUDIT_BACA)).toBe(false);
  });

  it('denies unknown roles', () => {
    expect(hasPermission('tidak_ada' as UserRole, Permission.DASHBOARD_BACA)).toBe(false);
    expect(getPermissions('tidak_ada' as UserRole)).toEqual([]);
  });

  it('grants Ketua all module permissions while preserving protected operations', () => {
    expect(getPermissions(UserRole.KETUA)).toHaveLength(35);
    expect(hasPermission(UserRole.KETUA, Permission.PEMBAYARAN_AJUKAN_BATAL)).toBe(false);
    expect(hasPermission(UserRole.KETUA, Permission.PELANGGAN_HAPUS)).toBe(false);
    expect(hasPermission(UserRole.KETUA, Permission.SETORAN_AJUHKAN)).toBe(true);
    expect(hasPermission(UserRole.KETUA, Permission.SETORAN_VERIFIKASI)).toBe(true);
    expect(hasPermission(UserRole.KETUA, Permission.KAS_TULIS)).toBe(false);
    expect(hasPermission(UserRole.KETUA, Permission.KEUANGAN_BACA)).toBe(false);
    expect(hasPermission(UserRole.KETUA, Permission.KEUANGAN_DETAIL_BACA)).toBe(true);
    expect(hasPermission(UserRole.KETUA, Permission.PERSETUJUAN_BACA)).toBe(true);
    expect(hasPermission(UserRole.KETUA, Permission.PENGELUARAN_SETUJUI)).toBe(true);
    expect(hasPermission(UserRole.KETUA, Permission.LAPORAN_PENGESAHKAN)).toBe(true);
    expect(hasPermission(UserRole.KETUA, Permission.KEUANGAN_TULIS)).toBe(false);
    expect(hasPermission(UserRole.BENDAHARA, Permission.KEUANGAN_BACA)).toBe(true);
    expect(hasPermission(UserRole.BENDAHARA, Permission.KEUANGAN_TULIS)).toBe(true);
    expect(hasPermission(UserRole.BENDAHARA, Permission.LAPORAN_AJUKAN_PENGESAHAN)).toBe(true);
    expect(hasPermission(UserRole.BENDAHARA, Permission.PERSETUJUAN_BACA)).toBe(false);
    expect(hasPermission(UserRole.BENDAHARA, Permission.PENGELUARAN_SETUJUI)).toBe(false);
    expect(hasPermission(UserRole.SEKRETARIS, Permission.KEUANGAN_BACA)).toBe(false);
    expect(hasPermission(UserRole.SEKRETARIS, Permission.KAS_BACA)).toBe(true);
    expect(hasPermission(UserRole.SEKRETARIS, Permission.SETORAN_BACA)).toBe(true);
    expect(hasPermission(UserRole.SEKSI_IURAN, Permission.KEUANGAN_TULIS)).toBe(false);
    expect(hasPermission(UserRole.KETUA, Permission.PERIODE_TUTUP)).toBe(false);
    expect(hasPermission(UserRole.KETUA, Permission.PERIODE_BUKA)).toBe(true);
  });

  it('separates administrative and financial settings permissions', () => {
    expect(hasPermission(UserRole.KETUA, Permission.PENGATURAN_UBAH)).toBe(true);
    expect(hasPermission(UserRole.KETUA, Permission.PENGATURAN_ADMIN_UBAH)).toBe(false);
    expect(hasPermission(UserRole.KETUA, Permission.PENGATURAN_KEUANGAN_UBAH)).toBe(false);

    expect(hasPermission(UserRole.SEKRETARIS, Permission.PENGATURAN_ADMIN_UBAH)).toBe(true);
    expect(hasPermission(UserRole.SEKRETARIS, Permission.PENGATURAN_KEUANGAN_UBAH)).toBe(false);
    expect(hasPermission(UserRole.SEKRETARIS, Permission.PENGATURAN_UBAH)).toBe(false);

    expect(hasPermission(UserRole.BENDAHARA, Permission.PENGATURAN_ADMIN_UBAH)).toBe(false);
    expect(hasPermission(UserRole.BENDAHARA, Permission.PENGATURAN_KEUANGAN_UBAH)).toBe(true);
    expect(hasPermission(UserRole.BENDAHARA, Permission.PENGATURAN_UBAH)).toBe(false);
  });

  it('keeps maker-checker separation for payment cancellation', () => {
    expect(hasPermission(UserRole.BENDAHARA, Permission.PEMBAYARAN_CATAT)).toBe(false);
    expect(hasPermission(UserRole.BENDAHARA, Permission.TUNGGAKAN_BATALKAN)).toBe(false);
    expect(hasPermission(UserRole.KETUA, Permission.TUNGGAKAN_BATALKAN)).toBe(true);
    expect(hasPermission(UserRole.KETUA, Permission.TAGIHAN_SETUJUI_BATAL)).toBe(true);
    expect(hasPermission(UserRole.KETUA, Permission.TAGIHAN_BATALKAN)).toBe(false);
    expect(hasPermission(UserRole.SEKSI_IURAN, Permission.TAGIHAN_AJUKAN_BATAL)).toBe(true);
    expect(hasPermission(UserRole.BENDAHARA, Permission.PEMBAYARAN_AJUKAN_BATAL)).toBe(true);
    expect(hasPermission(UserRole.BENDAHARA, Permission.PEMBAYARAN_SETUJUI_BATAL)).toBe(false);
    expect(hasPermission(UserRole.SEKSI_IURAN, Permission.PEMBAYARAN_CATAT)).toBe(true);
    expect(hasPermission(UserRole.SEKSI_IURAN, Permission.PEMBAYARAN_AJUKAN_BATAL)).toBe(true);
    expect(hasPermission(UserRole.SEKSI_IURAN, Permission.PEMBAYARAN_SETUJUI_BATAL)).toBe(false);
    expect(hasPermission(UserRole.KETUA, Permission.PEMBAYARAN_SETUJUI_BATAL)).toBe(true);
  });
});

describe('invitation role assignment', () => {
  it('allows Ketua to invite staff roles but not customers', () => {
    for (const role of ALL_ROLES.filter((item) => item !== UserRole.WARGA)) {
      expect(canInviteRole(UserRole.KETUA, role)).toBe(true);
    }
    expect(canInviteRole(UserRole.KETUA, UserRole.WARGA)).toBe(false);
  });

  it('limits Sekretaris to operational roles', () => {
    expect(canInviteRole(UserRole.SEKRETARIS, UserRole.SEKSI_IURAN)).toBe(true);
    expect(canInviteRole(UserRole.SEKRETARIS, UserRole.SEKSI_OPERASIONAL)).toBe(true);
    expect(canInviteRole(UserRole.SEKRETARIS, UserRole.SEKSI_PENYULUHAN)).toBe(true);
    expect(canInviteRole(UserRole.SEKRETARIS, UserRole.WARGA)).toBe(false);
    expect(canInviteRole(UserRole.SEKRETARIS, UserRole.KETUA)).toBe(false);
    expect(canInviteRole(UserRole.SEKRETARIS, UserRole.PELINDUNG)).toBe(false);
    expect(canInviteRole(UserRole.SEKRETARIS, UserRole.BENDAHARA)).toBe(false);
    expect(canInviteRole(UserRole.SEKRETARIS, UserRole.SEKRETARIS)).toBe(false);
  });

  it('denies role assignment by other roles', () => {
    expect(canInviteRole(UserRole.BENDAHARA, UserRole.WARGA)).toBe(false);
    expect(canInviteRole(UserRole.WARGA, UserRole.SEKSI_IURAN)).toBe(false);
  });
});

describe('user account management policy', () => {
  it('allows Ketua to manage every role', () => {
    for (const role of ALL_ROLES) {
      expect(canManageUserRole(UserRole.KETUA, role)).toBe(true);
    }
  });

  it('prevents Sekretaris from changing privileged accounts', () => {
    expect(canManageUserRole(UserRole.SEKRETARIS, UserRole.WARGA)).toBe(true);
    expect(canManageUserRole(UserRole.SEKRETARIS, UserRole.SEKSI_IURAN)).toBe(true);
    expect(canManageUserRole(UserRole.SEKRETARIS, UserRole.SEKSI_OPERASIONAL)).toBe(true);
    expect(canManageUserRole(UserRole.SEKRETARIS, UserRole.SEKSI_PENYULUHAN)).toBe(true);
    expect(canManageUserRole(UserRole.SEKRETARIS, UserRole.PELINDUNG)).toBe(false);
    expect(canManageUserRole(UserRole.SEKRETARIS, UserRole.KETUA)).toBe(false);
    expect(canManageUserRole(UserRole.SEKRETARIS, UserRole.BENDAHARA)).toBe(false);
    expect(canManageUserRole(UserRole.SEKRETARIS, UserRole.SEKRETARIS)).toBe(false);
  });
});
