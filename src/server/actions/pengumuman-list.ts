'use server';

import { getServerSession } from '@/lib/auth-server';
import { canWritePengumuman } from '@/server/auth/page-access';
import { listPengumumanAdmin } from '@/server/services/pengumuman';

export interface PengumumanListActionResult {
  rows: Awaited<ReturnType<typeof listPengumumanAdmin>>['rows'];
  total: number;
}

export async function listPengumumanAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
}): Promise<PengumumanListActionResult | { error: string }> {
  const session = await getServerSession();
  if (!session?.user || !canWritePengumuman(session.user)) {
    return { error: 'Tidak berhak mengakses pengumuman' };
  }

  return listPengumumanAdmin({
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 25,
    search: params.search,
  });
}
