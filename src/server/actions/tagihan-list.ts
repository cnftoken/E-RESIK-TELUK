'use server';

import { getServerSession } from '@/lib/auth-server';
import { Permission, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { listTagihan } from '@/server/services/tagihan-list';

export interface TagihanListActionResult {
  rows: Awaited<ReturnType<typeof listTagihan>>['rows'];
  total: number;
  allPeriodes: Awaited<ReturnType<typeof listTagihan>>['allPeriodes'];
}

export async function listTagihanAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  periode?: string;
}): Promise<TagihanListActionResult | { error: string }> {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TAGIHAN_BACA)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const isFeeOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFeeOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFeeOfficer && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  return listTagihan({
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
    status: params.status,
    periode: params.periode,
    wilayahId,
  });
}
