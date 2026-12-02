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
