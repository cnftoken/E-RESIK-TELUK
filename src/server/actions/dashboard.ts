'use server';

import { getServerSession } from '@/lib/auth-server';
import { canAccessDashboard, getWilayahFilter } from '@/server/auth/page-access';
import { getDashboardStats, getWilayahList } from '@/server/services/dashboard';

export interface DashboardData {
  wilayahList: Array<{ id: string; nama: string; kode: string }>;
  stats: Awaited<ReturnType<typeof getDashboardStats>>;
}

export async function getDashboardAction(params: {
  periode: string;
  wilayahId?: string;
}): Promise<DashboardData | { error: string }> {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) {
    return { error: 'Tidak berhak mengakses dashboard' };
  }

  const userWilayahId = getWilayahFilter(session.user);
  const effectiveWilayahId = userWilayahId ?? params.wilayahId;

  const [wilayahList, stats] = await Promise.all([
    getWilayahList(),
    getDashboardStats({
      periode: params.periode,
      wilayahId: effectiveWilayahId,
    }),
  ]);

  return { wilayahList, stats };
}
