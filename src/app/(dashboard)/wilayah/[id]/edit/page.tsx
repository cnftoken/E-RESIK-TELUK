import { notFound, redirect } from 'next/navigation';

import { getServerSession } from '@/lib/auth-server';
import { getWilayahDetailAction, getWilayahListAction } from '@/server/actions/wilayah';
import { canManageWilayah } from '@/server/services/wilayah';

import { WilayahEditForm } from './WilayahEditForm';

export default async function EditWilayahPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession();
  if (!session?.user || !canManageWilayah(session.user.role)) redirect('/dashboard');

  const { id } = await params;
  const [wilayah, result] = await Promise.all([
    getWilayahDetailAction(id),
    getWilayahListAction({ page: 1, pageSize: 1000 }),
  ]);

  if (!wilayah) notFound();
  if ('error' in result) redirect('/wilayah');

  const parents = result.rows
    .filter(
      (row) => row.id !== id && (row.isActive || row.id === wilayah.parentId) && row.level < 3
    )
    .map(({ id: parentId, kode, nama, level }) => ({ id: parentId, kode, nama, level }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Edit Wilayah</h1>
        <p className="text-muted-foreground">Perbarui kode, nama, hierarki, dan status wilayah.</p>
      </div>
      <WilayahEditForm wilayah={wilayah} parents={parents} />
    </div>
  );
}
