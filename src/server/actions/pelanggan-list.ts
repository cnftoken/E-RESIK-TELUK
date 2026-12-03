'use server';

import { getServerSession } from '@/lib/auth-server';
import { Permission, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { getUserWilayahId, isFieldOfficer } from '@/server/auth/page-access';
import { listPelanggan, listPelangganDropdown } from '@/server/services/pelanggan-list';
import { getPelangganIdForUser } from '@/server/services/portal-warga';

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
  if (!session?.user || !userHasPermission(session.user, Permission.PELANGGAN_BACA)) {
    return { error: 'Tidak berhak mengakses' };
  }
  const wilayahId = getUserWilayahId(session.user);
  if (isFieldOfficer(session.user) && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  const pelangganId =
    session.user.role === UserRole.WARGA ? await getPelangganIdForUser(session.user.id) : undefined;
  if (session.user.role === UserRole.WARGA && !pelangganId) return { rows: [], total: 0 };

  return listPelanggan({
    pelangganId: pelangganId ?? undefined,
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
  if (!session?.user || !userHasPermission(session.user, Permission.PELANGGAN_BACA)) {
    return { error: 'Tidak berhak mengakses' };
  }
  const wilayahId = getUserWilayahId(session.user);
  if (isFieldOfficer(session.user) && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }
  const pelangganId =
    session.user.role === UserRole.WARGA ? await getPelangganIdForUser(session.user.id) : undefined;
  if (session.user.role === UserRole.WARGA && !pelangganId) return { pelanggan: [] };

  return {
    pelanggan: await listPelangganDropdown({
      wilayahId: wilayahId ?? undefined,
      pelangganId: pelangganId ?? undefined,
    }),
  };
}
