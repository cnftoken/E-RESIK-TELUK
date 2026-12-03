'use server';

import { getServerSession } from '@/lib/auth-server';
import { Permission } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { canAccessDashboard, getWilayahFilter, isFieldOfficer } from '@/server/auth/page-access';
import {
  getCashDashboardStats,
  getComplaintDashboardStats,
  getDashboardPeriodOptions,
  getDashboardStats,
  getEducationDashboardStats,
  getOperationalDashboardStats,
  getSetoranDashboardStats,
  getWilayahList,
} from '@/server/services/dashboard';

export interface DashboardData {
  wilayahList: Array<{ id: string; nama: string; kode: string }>;
  stats: Awaited<ReturnType<typeof getDashboardStats>>;
  operationalStats?: Awaited<ReturnType<typeof getOperationalDashboardStats>>;
  educationStats?: Awaited<ReturnType<typeof getEducationDashboardStats>>;
  cashStats?: Awaited<ReturnType<typeof getCashDashboardStats>>;
  setoranStats?: Awaited<ReturnType<typeof getSetoranDashboardStats>>;
  complaintStats?: Awaited<ReturnType<typeof getComplaintDashboardStats>>;
}

export async function getDashboardAction(params: {
  periode: string;
  wilayahId?: string;
}): Promise<DashboardData | { error: string }> {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) {
    return { error: 'Tidak berhak mengakses dashboard' };
  }

  const allowedPeriods = getDashboardPeriodOptions();
  if (!allowedPeriods.includes(params.periode)) {
    return { error: 'Periode dashboard tidak valid' };
  }

  const fieldOfficer = isFieldOfficer(session.user);
  const userWilayahId = getWilayahFilter(session.user);
  if (fieldOfficer && !userWilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini' };
  }
  const effectiveWilayahId = fieldOfficer ? (userWilayahId ?? undefined) : params.wilayahId;

  const [
    wilayahList,
    stats,
    operationalStats,
    educationStats,
    cashStats,
    setoranStats,
    complaintStats,
  ] = await Promise.all([
    getWilayahList(fieldOfficer ? effectiveWilayahId : undefined),
    getDashboardStats({
      periode: params.periode,
      wilayahId: effectiveWilayahId,
    }),
    userHasPermission(session.user, Permission.OPERASIONAL_TULIS)
      ? getOperationalDashboardStats(effectiveWilayahId)
      : undefined,
    userHasPermission(session.user, Permission.PENYULUHAN_TULIS)
      ? getEducationDashboardStats()
      : undefined,
    userHasPermission(session.user, Permission.KAS_BACA) ? getCashDashboardStats() : undefined,
    userHasPermission(session.user, Permission.SETORAN_VERIFIKASI)
      ? getSetoranDashboardStats(params.periode, effectiveWilayahId)
      : undefined,
    userHasPermission(session.user, Permission.KELUAHAN_PROSES)
      ? getComplaintDashboardStats(effectiveWilayahId)
      : undefined,
  ]);

  return {
    wilayahList,
    stats,
    operationalStats,
    educationStats,
    cashStats,
    setoranStats,
    complaintStats,
  };
}
