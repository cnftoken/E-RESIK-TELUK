'use server';

import { getServerSession } from '@/lib/auth-server';
import { canAccessDashboard } from '@/server/auth/page-access';
import { listKategori, listKategoriDropdown } from '@/server/services/kategori-list';

export interface KategoriListActionResult {
  rows: Awaited<ReturnType<typeof listKategori>>['rows'];
  total: number;
}

export interface KategoriDropdownActionResult {
  kategori: Awaited<ReturnType<typeof listKategoriDropdown>>;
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

export async function listKategoriDropdownAction(): Promise<
  KategoriDropdownActionResult | { error: string }
> {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  return { kategori: await listKategoriDropdown() };
}
