import { redirect } from 'next/navigation';

import { getServerSession } from '@/lib/auth-server';
import { getWilayahListAction } from '@/server/actions/wilayah';
import { canManageWilayah } from '@/server/services/wilayah';

import { WilayahCreateForm } from './WilayahCreateForm';

export default async function TambahWilayahPage({
  searchParams,
}: {
  searchParams: Promise<{ parent?: string }>;
}) {
  const session = await getServerSession();
  if (!session?.user || !canManageWilayah(session.user.role)) {
    redirect('/dashboard');
  }

  const [{ parent: initialParentId }, result] = await Promise.all([
    searchParams,
    getWilayahListAction({ page: 1, pageSize: 1000 }),
  ]);

  if ('error' in result) {
    redirect('/wilayah');
  }

  const parents = result.rows
    .filter((row) => row.isActive && row.level < 3)
    .map(({ id, kode, nama, level }) => ({ id, kode, nama, level }));

  const validParentId = parents.some((parent) => parent.id === initialParentId)
    ? initialParentId
    : '';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Tambah Wilayah</h1>
        <p className="text-muted-foreground">Tambahkan RW, RT, atau Blok ke struktur wilayah.</p>
      </div>
      <WilayahCreateForm parents={parents} initialParentId={validParentId} />
    </div>
  );
}
