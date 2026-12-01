'use server';

import { getServerSession } from '@/lib/auth-server';
import { canAccessDashboard } from '@/server/auth/page-access';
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

  const [wilayahList, stats] = await Promise.all([
    getWilayahList(),
    getDashboardStats({
      periode: params.periode,
      wilayahId: params.wilayahId,
    }),
  ]);

  return { wilayahList, stats };
}
