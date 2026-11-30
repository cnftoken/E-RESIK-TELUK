import 'server-only';

import { type Permission, type UserRole, hasPermission } from '@/lib/domain';

interface RoleCarrier {
  role: string;
}

export function userHasPermission(
  user: RoleCarrier | null | undefined,
  permission: Permission
): boolean {
  if (!user?.role) return false;
  return hasPermission(user.role as UserRole, permission);
}

export function userHasAnyPermission(
  user: RoleCarrier | null | undefined,
  permissions: readonly Permission[]
): boolean {
  return permissions.some((permission) => userHasPermission(user, permission));
}
