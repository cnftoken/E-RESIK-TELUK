'use server';

import { getServerSession } from '@/lib/auth-server';
import { canAccessDashboard } from '@/server/auth/page-access';
import { listWilayah } from '@/server/services/wilayah-list';

export interface WilayahListActionResult {
  rows: Awaited<ReturnType<typeof listWilayah>>['rows'];
  total: number;
}

export async function listWilayahAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
}): Promise<WilayahListActionResult | { error: string }> {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  return listWilayah({
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
  });
}
