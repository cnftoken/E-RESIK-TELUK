'use server';

import { getServerSession } from '@/lib/auth-server';
import { canAccessDashboard, canManageUsers } from '@/server/auth/page-access';
import {
  listActiveWilayahDropdown,
  listWilayah,
  listWilayahDropdown,
} from '@/server/services/wilayah-list';

export interface WilayahListActionResult {
  rows: Awaited<ReturnType<typeof listWilayah>>['rows'];
  total: number;
}

export interface WilayahDropdownActionResult {
  wilayah: Awaited<ReturnType<typeof listWilayahDropdown>>;
}

export async function listWilayahAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
}): Promise<WilayahListActionResult | { error: string }> {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  return listWilayah({
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
  });
}

export async function listActiveWilayahAssignmentAction(): Promise<
  WilayahDropdownActionResult | { error: string }
> {
  const session = await getServerSession();
  if (!session?.user || !canManageUsers(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  return { wilayah: await listActiveWilayahDropdown() };
}

export async function listWilayahDropdownAction(): Promise<
  WilayahDropdownActionResult | { error: string }
> {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  return { wilayah: await listWilayahDropdown() };
}
