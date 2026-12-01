'use server';

import { getServerSession } from '@/lib/auth-server';
import { isFieldOfficer } from '@/server/auth/page-access';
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
  if (!session?.user) {
    return { error: 'Tidak berhak mengakses' };
  }

  const officer = isFieldOfficer(session.user);

  return listTunggakan({
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
    status: params.status,
    isFieldOfficer: officer,
    userId: officer ? session.user.id : undefined,
  });
}
