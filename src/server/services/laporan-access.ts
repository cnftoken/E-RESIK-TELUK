import { eq } from 'drizzle-orm';

import { db } from '@/db';
import { users } from '@/db/schema';
import { Permission, UserRole, hasPermission } from '@/lib/domain';

export interface ReportAccess {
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

  return {
    scope: wilayahBound ? (wilayahId ? 'wilayah' : 'none') : 'all',
    wilayahId: wilayahBound ? wilayahId : null,
    revenue:
      !!role &&
      hasPermission(role, Permission.TAGIHAN_BACA) &&
      hasPermission(role, Permission.PEMBAYARAN_BACA),
    arrears: !!role && hasPermission(role, Permission.TUNGGAKAN_BACA),
    payments: !!role && hasPermission(role, Permission.PEMBAYARAN_BACA),
    customers: !!role && hasPermission(role, Permission.PELANGGAN_BACA),
    deposits:
      !!role &&
      (hasPermission(role, Permission.SETORAN_AJUHKAN) ||
        hasPermission(role, Permission.SETORAN_VERIFIKASI)),
    collections: !!role && hasPermission(role, Permission.TUNGGAKAN_BACA),
    operations: !!role && hasPermission(role, Permission.OPERASIONAL_TULIS),
    education: !!role && hasPermission(role, Permission.PENYULUHAN_TULIS),
  };
}

export async function getReportAccessForUser(userId: string): Promise<ReportAccess> {
  const [user] = await db
    .select({ role: users.role, wilayahId: users.wilayahId })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  return buildReportAccess(user);
}
