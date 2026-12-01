import 'server-only';

import { Permission, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';

interface RoleCarrier {
  role: string;
}

export function canAccessDashboard(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.DASHBOARD_BACA);
}

export function canManageUsers(user: RoleCarrier | null | undefined): boolean {
  return userHasPermission(user, Permission.PENGGUNA_KELOLA);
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
  return user?.role === UserRole.SEKSI_IURAN;
}
