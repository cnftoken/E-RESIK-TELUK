'use server';

import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import { canAccessDashboard, getUserWilayahId, isFieldOfficer } from '@/server/auth/page-access';
import { listPelanggan, listPelangganDropdown } from '@/server/services/pelanggan-list';
import { getPelangganIdForUser } from '@/server/services/portal-warga';
import { getWilayahScopeIds } from '@/server/services/wilayah-scope';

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

  const wilayahIds = wilayahId ? await getWilayahScopeIds(wilayahId) : undefined;
  const pelangganId =
    session.user.role === UserRole.WARGA ? await getPelangganIdForUser(session.user.id) : undefined;
  if (session.user.role === UserRole.WARGA && !pelangganId) return { rows: [], total: 0 };

  return listPelanggan({
    pelangganId: pelangganId ?? undefined,
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
    status: params.status,
    wilayahIds,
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
  const wilayahIds = wilayahId ? await getWilayahScopeIds(wilayahId) : undefined;
  const pelangganId = session.user.role === UserRole.WARGA
    ? await getPelangganIdForUser(session.user.id)
    : undefined;
  if (session.user.role === UserRole.WARGA && !pelangganId) return { pelanggan: [] };

  return {
    pelanggan: await listPelangganDropdown({ wilayahIds, pelangganId: pelangganId ?? undefined }),
  };
}
