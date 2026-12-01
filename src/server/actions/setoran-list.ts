'use server';

import { getServerSession } from '@/lib/auth-server';
import { Permission, UserRole, hasPermission } from '@/lib/domain';
import { listSetoran } from '@/server/services/setoran-list';

export interface SetoranListActionResult {
  rows: Awaited<ReturnType<typeof listSetoran>>['rows'];
  total: number;
  periodeOptions: Awaited<ReturnType<typeof listSetoran>>['periodeOptions'];
}

export async function listSetoranAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  periode?: string;
}): Promise<SetoranListActionResult | { error: string }> {
  const session = await getServerSession();
  const role = session?.user?.role as UserRole | undefined;
  const canSubmit = role && hasPermission(role, Permission.SETORAN_AJUHKAN);
  const canVerify = role && hasPermission(role, Permission.SETORAN_VERIFIKASI);
  if (!session?.user || !(canSubmit || canVerify)) {
    return { error: 'Tidak berhak mengakses setoran' };
  }

  const isFieldOfficer = role === UserRole.SEKSI_IURAN;

  return listSetoran({
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
    status: params.status,
    periode: params.periode,
    petugasId: isFieldOfficer ? session.user.id : undefined,
  });
}
