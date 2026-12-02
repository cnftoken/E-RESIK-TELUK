'use server';

import { getServerSession } from '@/lib/auth-server';
import { Permission, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { listTunggakan } from '@/server/services/tunggakan-list';

export interface TunggakanListActionResult {
  rows: Awaited<ReturnType<typeof listTunggakan>>['rows'];
  total: number;
}

export async function listTunggakanAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
}): Promise<TunggakanListActionResult | { error: string }> {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TUNGGAKAN_BACA)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const isFeeOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFeeOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFeeOfficer && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  return listTunggakan({
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
    status: params.status,
    wilayahId,
  });
}
