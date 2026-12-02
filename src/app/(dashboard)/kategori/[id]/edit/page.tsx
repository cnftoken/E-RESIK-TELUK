import { notFound, redirect } from 'next/navigation';

import { getServerSession } from '@/lib/auth-server';
import { getKategoriDetailAction } from '@/server/actions/kategori';
import { canManageKategori } from '@/server/services/kategori';

import { KategoriEditForm } from './KategoriEditForm';

export default async function EditKategoriPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession();
  if (!session?.user || !canManageKategori(session.user.role)) redirect('/dashboard');
  const { id } = await params;
  const kategori = await getKategoriDetailAction(id);
  if (!kategori) notFound();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Edit Kategori Pelanggan</h1>
        <p className="text-muted-foreground">
          Perbarui kode, nama, deskripsi, dan status kategori.
        </p>
      </div>
      <KategoriEditForm kategori={kategori} />
    </div>
  );
}
