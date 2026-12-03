'use server';

import { getServerSession } from '@/lib/auth-server';
import { Permission } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import {
  canAccessDashboard,
  getKeluhanCategories,
  getWilayahFilter,
  isFieldOfficer,
} from '@/server/auth/page-access';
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
  permissions: {
    customers: boolean;
    bills: boolean;
    payments: boolean;
    arrears: boolean;
    complaints: boolean;
    deposits: boolean;
    cash: boolean;
    operational: boolean;
    education: boolean;
  };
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
  const canVerifyDeposits = userHasPermission(session.user, Permission.SETORAN_VERIFIKASI);
  const permissions = {
    customers: userHasPermission(session.user, Permission.PELANGGAN_BACA),
    bills: userHasPermission(session.user, Permission.TAGIHAN_BACA),
    payments: userHasPermission(session.user, Permission.PEMBAYARAN_BACA),
    arrears: userHasPermission(session.user, Permission.TUNGGAKAN_BACA),
    complaints:
      userHasPermission(session.user, Permission.KELUAHAN_PROSES) ||
      userHasPermission(session.user, Permission.KELUHAN_UMUM_PROSES) ||
      userHasPermission(session.user, Permission.KELUHAN_IURAN_PROSES) ||
      userHasPermission(session.user, Permission.KELUHAN_OPERASIONAL_PROSES),
    deposits:
      userHasPermission(session.user, Permission.SETORAN_BACA) ||
      userHasPermission(session.user, Permission.SETORAN_AJUHKAN) ||
      userHasPermission(session.user, Permission.SETORAN_VERIFIKASI),
    cash: userHasPermission(session.user, Permission.KAS_BACA),
    operational: userHasPermission(session.user, Permission.OPERASIONAL_TULIS),
    education: userHasPermission(session.user, Permission.PENYULUHAN_TULIS),
  };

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
    getDashboardStats(
      {
        periode: params.periode,
        wilayahId: effectiveWilayahId,
      },
      {
        customers: permissions.customers,
        bills: permissions.bills,
        payments: permissions.payments,
        arrears: permissions.arrears,
        complaints: permissions.complaints,
        complaintCategories: getKeluhanCategories(session.user),
        deposits: permissions.deposits,
        depositOwnerId:
          permissions.deposits && session.user.role === 'seksi_iuran' ? session.user.id : undefined,
      }
    ),
    permissions.operational ? getOperationalDashboardStats(effectiveWilayahId) : undefined,
    permissions.education ? getEducationDashboardStats() : undefined,
    permissions.cash ? getCashDashboardStats(params.periode) : undefined,
    canVerifyDeposits ? getSetoranDashboardStats(params.periode, effectiveWilayahId) : undefined,
    permissions.complaints
      ? getComplaintDashboardStats(effectiveWilayahId, getKeluhanCategories(session.user))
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
    permissions,
  };
}
