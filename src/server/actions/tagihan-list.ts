'use server';

import { getServerSession } from '@/lib/auth-server';
import { isFieldOfficer } from '@/server/auth/page-access';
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
  if (!session?.user) {
    return { error: 'Tidak berhak mengakses' };
  }

  const officer = isFieldOfficer(session.user);

  return listTagihan({
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
    status: params.status,
    periode: params.periode,
    isFieldOfficer: officer,
    userId: officer ? session.user.id : undefined,
  });
}
