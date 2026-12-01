import 'server-only';

import { Permission, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';

interface RoleCarrier {
  role: string;
  wilayahId?: string | null;
}

export function canAccessDashboard(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.DASHBOARD_BACA);
}

export function canManageUsers(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.PENGGUNA_KELOLA);
}

export function canManageSettings(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.PENGATURAN_UBAH);
}

export function canViewAudit(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.AUDIT_BACA);
}

export function canWritePengumuman(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.PENGUMUMAN_TULIS);
}

export function canProcessKeluhan(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.KELUAHAN_PROSES);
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
