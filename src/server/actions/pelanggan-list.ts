'use server';

import { getServerSession } from '@/lib/auth-server';
import { canAccessDashboard, getUserWilayahId, isFieldOfficer } from '@/server/auth/page-access';
import { listPelanggan, listPelangganDropdown } from '@/server/services/pelanggan-list';

export interface PelangganListActionResult {
  rows: Awaited<ReturnType<typeof listPelanggan>>['rows'];
  total: number;
}

export interface PelangganDropdownActionResult {
  pelanggan: Awaited<ReturnType<typeof listPelangganDropdown>>;
}

export async function listPelangganAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
}): Promise<PelangganListActionResult | { error: string }> {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }
  const wilayahId = getUserWilayahId(session.user);
  if (isFieldOfficer(session.user) && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  return listPelanggan({
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
    status: params.status,
    wilayahId: wilayahId ?? undefined,
  });
}

export async function listPelangganDropdownAction(): Promise<
  PelangganDropdownActionResult | { error: string }
> {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }
  const wilayahId = getUserWilayahId(session.user);
  if (isFieldOfficer(session.user) && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  return { pelanggan: await listPelangganDropdown({ wilayahId: wilayahId ?? undefined }) };
}
