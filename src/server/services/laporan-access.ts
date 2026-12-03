import { eq } from 'drizzle-orm';

import { db } from '@/db';
import { users } from '@/db/schema';
import { Permission, UserRole, hasPermission } from '@/lib/domain';

export interface ReportAccess {
  canRead: boolean;
  scope: 'all' | 'wilayah' | 'none';
  wilayahId: string | null;
  revenue: boolean;
  arrears: boolean;
  payments: boolean;
  customers: boolean;
  deposits: boolean;
  collections: boolean;
  operations: boolean;
  education: boolean;
}

interface ReportUser {
  role: string;
  wilayahId?: string | null;
}

export function buildReportAccess(user: ReportUser | null | undefined): ReportAccess {
  const role = user?.role as UserRole | undefined;
  const wilayahBound = role === UserRole.SEKSI_IURAN || role === UserRole.SEKSI_OPERASIONAL;
  const wilayahId = user?.wilayahId ?? null;
  const canRead = !!role && hasPermission(role, Permission.LAPORAN_BACA);

  return {
    canRead,
    scope: wilayahBound ? (wilayahId ? 'wilayah' : 'none') : 'all',
    wilayahId: wilayahBound ? wilayahId : null,
    revenue:
      canRead &&
      hasPermission(role, Permission.TAGIHAN_BACA) &&
      hasPermission(role, Permission.PEMBAYARAN_BACA),
    arrears: canRead && hasPermission(role, Permission.TUNGGAKAN_BACA),
    payments: canRead && hasPermission(role, Permission.PEMBAYARAN_BACA),
    customers: canRead && hasPermission(role, Permission.PELANGGAN_BACA),
    deposits:
      canRead &&
      (hasPermission(role, Permission.SETORAN_BACA) ||
        hasPermission(role, Permission.SETORAN_AJUHKAN) ||
        hasPermission(role, Permission.SETORAN_VERIFIKASI)),
    collections: canRead && hasPermission(role, Permission.TUNGGAKAN_BACA),
    operations: canRead && hasPermission(role, Permission.OPERASIONAL_TULIS),
    education: canRead && hasPermission(role, Permission.PENYULUHAN_TULIS),
  };
}

export async function getReportAccessForUser(userId: string): Promise<ReportAccess> {
  const [user] = await db
    .select({ role: users.role, wilayahId: users.wilayahId, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  return buildReportAccess(user?.isActive ? user : undefined);
}
