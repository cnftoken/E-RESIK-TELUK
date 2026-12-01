'use server';

import { getServerSession } from '@/lib/auth-server';
import { canAccessDashboard } from '@/server/auth/page-access';
import { listBukuKas } from '@/server/services/buku-kas-list';

export interface BukuKasListActionResult {
  rows: Awaited<ReturnType<typeof listBukuKas>>['rows'];
  total: number;
}

export async function listBukuKasAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
}): Promise<BukuKasListActionResult | { error: string }> {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  return listBukuKas({
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
    status: params.status,
  });
}
