'use server';

import { getServerSession } from '@/lib/auth-server';
import { canManageUsers } from '@/server/auth/page-access';
import { listPengguna } from '@/server/services/pengguna-list';

export interface PenggunaListActionResult {
  rows: Awaited<ReturnType<typeof listPengguna>>['rows'];
  total: number;
}

export async function listPenggunaAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
}): Promise<PenggunaListActionResult | { error: string }> {
  const session = await getServerSession();
  if (!session?.user || !canManageUsers(session.user)) {
    return { error: 'Tidak berhak mengakses manajemen pengguna' };
  }

  return listPengguna({
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
  });
}
