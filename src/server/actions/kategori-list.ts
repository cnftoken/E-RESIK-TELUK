'use server';

import { getServerSession } from '@/lib/auth-server';
import { canAccessDashboard } from '@/server/auth/page-access';
import { listKategori } from '@/server/services/kategori-list';

export interface KategoriListActionResult {
  rows: Awaited<ReturnType<typeof listKategori>>['rows'];
  total: number;
}

export async function listKategoriAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
}): Promise<KategoriListActionResult | { error: string }> {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  return listKategori({
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
  });
}
