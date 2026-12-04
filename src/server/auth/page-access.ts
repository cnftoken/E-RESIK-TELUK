import 'server-only';

import { KeluhanKategori, PengumumanJenis, Permission, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';

interface RoleCarrier {
  role: string;
  wilayahId?: string | null;
}

export function canAccessDashboard(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.DASHBOARD_BACA);
}

export function canViewPembayaran(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.PEMBAYARAN_BACA);
}

export function canRecordPembayaran(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.PEMBAYARAN_CATAT);
}

export function canViewTagihan(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.TAGIHAN_BACA);
}

export function canViewTarif(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.TARIFF_BACA);
}

export function canViewTunggakan(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.TUNGGAKAN_BACA);
}

export function canAccessKeuangan(user: RoleCarrier | null | undefined): boolean {
  if (user?.role === UserRole.BENDAHARA) return userHasPermission(user, Permission.KEUANGAN_BACA);
  return user?.role === UserRole.KETUA && userHasPermission(user, Permission.KEUANGAN_DETAIL_BACA);
}

export function canWriteKeuangan(user: RoleCarrier | null | undefined): boolean {
  return user?.role === UserRole.BENDAHARA && userHasPermission(user, Permission.KEUANGAN_TULIS);
}

export function canViewBukuKas(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.KAS_BACA);
}

export function canWriteKas(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.KAS_TULIS);
}

export function canClosePeriod(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.PERIODE_TUTUP);
}

export function canReopenPeriod(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.PERIODE_BUKA);
}

export function canCancelPembayaran(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.PEMBAYARAN_AJUKAN_BATAL);
}

export function canManageUsers(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.PENGGUNA_KELOLA);
}

export function canManageSettings(user: RoleCarrier | null | undefined): boolean {
  return (
    canManageAdministrativeSettings(user) ||
    canManageFinancialSettings(user) ||
    userHasPermission(user, Permission.PENGATURAN_UBAH)
  );
}

export function canManageAdministrativeSettings(user: RoleCarrier | null | undefined): boolean {
  return (
    userHasPermission(user, Permission.PENGATURAN_UBAH) ||
    userHasPermission(user, Permission.PENGATURAN_ADMIN_UBAH)
  );
}

export function canManageFinancialSettings(user: RoleCarrier | null | undefined): boolean {
  return (
    userHasPermission(user, Permission.PENGATURAN_UBAH) ||
    userHasPermission(user, Permission.PENGATURAN_KEUANGAN_UBAH)
  );
}

export function canViewAudit(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.AUDIT_BACA);
}

export function canWritePengumuman(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.PENGUMUMAN_TULIS);
}

export function getAllowedPengumumanJenis(user: RoleCarrier | null | undefined): PengumumanJenis[] {
  if (!user || !userHasPermission(user, Permission.PENGUMUMAN_TULIS)) return [];
  if (user.role === UserRole.KETUA || user.role === UserRole.SEKRETARIS) {
    return Object.values(PengumumanJenis);
  }
  if (user.role === UserRole.SEKSI_PENYULUHAN) {
    return [PengumumanJenis.UMUM, PengumumanJenis.PENYULUHAN];
  }
  return [];
}

export function canProcessKeluhan(user: RoleCarrier | null | undefined): boolean {
  return [
    Permission.KELUAHAN_PROSES,
    Permission.KELUHAN_UMUM_PROSES,
    Permission.KELUHAN_IURAN_PROSES,
    Permission.KELUHAN_OPERASIONAL_PROSES,
  ].some((permission) => userHasPermission(user, permission));
}

export function getKeluhanCategories(user: RoleCarrier | null | undefined): KeluhanKategori[] {
  if (!user) return [];
  switch (user.role) {
    case UserRole.KETUA:
      return userHasPermission(user, Permission.KELUAHAN_PROSES)
        ? Object.values(KeluhanKategori)
        : [];
    case UserRole.SEKRETARIS:
      return userHasPermission(user, Permission.KELUHAN_UMUM_PROSES)
        ? [KeluhanKategori.UMUM_ADMINISTRASI]
        : [];
    case UserRole.SEKSI_IURAN:
      return userHasPermission(user, Permission.KELUHAN_IURAN_PROSES)
        ? [KeluhanKategori.TAGIHAN_PEMBAYARAN]
        : [];
    case UserRole.SEKSI_OPERASIONAL:
      return userHasPermission(user, Permission.KELUHAN_OPERASIONAL_PROSES)
        ? [KeluhanKategori.PENGANGKUTAN_KEBERSIHAN]
        : [];
    default:
      return [];
  }
}

export function isFieldOfficer(user: RoleCarrier | null | undefined): boolean {
  return user?.role === UserRole.SEKSI_IURAN || user?.role === UserRole.SEKSI_OPERASIONAL;
}

export function getUserWilayahId(user: RoleCarrier | null | undefined): string | null {
  if (!user) return null;
  if (user.role === UserRole.SEKSI_IURAN || user.role === UserRole.SEKSI_OPERASIONAL) {
    return user.wilayahId ?? null;
  }
  return null;
}

export function getWilayahFilter(user: RoleCarrier | null | undefined): string | null {
  const wilayahId = getUserWilayahId(user);
  return wilayahId;
}
