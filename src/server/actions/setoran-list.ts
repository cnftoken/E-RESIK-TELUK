'use server';

import { getServerSession } from '@/lib/auth-server';
import { Permission, SetoranStatus, UserRole, hasPermission } from '@/lib/domain';
import { listSetoran } from '@/server/services/setoran-list';

export interface SetoranListActionResult {
  rows: Awaited<ReturnType<typeof listSetoran>>['rows'];
  total: number;
  periodeOptions: Awaited<ReturnType<typeof listSetoran>>['periodeOptions'];
  petugasOptions: Awaited<ReturnType<typeof listSetoran>>['petugasOptions'];
}

export async function listSetoranAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  periode?: string;
  filterPetugasId?: string;
  tanggalDari?: string;
  tanggalSampai?: string;
}): Promise<SetoranListActionResult | { error: string }> {
  const session = await getServerSession();
  const role = session?.user?.role as UserRole | undefined;
  const canRead = role && hasPermission(role, Permission.SETORAN_BACA);
  const canSubmit = role && hasPermission(role, Permission.SETORAN_AJUHKAN);
  const canVerify = role && hasPermission(role, Permission.SETORAN_VERIFIKASI);
  if (!session?.user || !(canRead || canSubmit || canVerify)) {
    return { error: 'Tidak berhak mengakses setoran' };
  }

  const isFieldOfficer = role === UserRole.SEKSI_IURAN;
  const validDate = (value?: string) => {
    if (!value) return true;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return (
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day
    );
  };
  if (
    (params.status !== undefined &&
      params.status !== '' &&
      !Object.values(SetoranStatus).includes(params.status as SetoranStatus)) ||
    (params.periode !== undefined &&
      params.periode !== '' &&
      !/^\d{4}-\d{2}$/.test(params.periode)) ||
    (params.filterPetugasId !== undefined &&
      params.filterPetugasId !== '' &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        params.filterPetugasId
      )) ||
    !validDate(params.tanggalDari) ||
    !validDate(params.tanggalSampai) ||
    (params.tanggalDari && params.tanggalSampai && params.tanggalDari > params.tanggalSampai)
  ) {
    return { error: 'Rentang tanggal setoran tidak valid.' };
  }

  return listSetoran({
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
    status: params.status,
    periode: params.periode,
    petugasId: isFieldOfficer ? session.user.id : undefined,
    filterPetugasId: isFieldOfficer ? undefined : params.filterPetugasId,
    tanggalDari: params.tanggalDari,
    tanggalSampai: params.tanggalSampai,
  });
}
