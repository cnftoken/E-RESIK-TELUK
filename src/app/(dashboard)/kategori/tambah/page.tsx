import { redirect } from 'next/navigation';

import { getServerSession } from '@/lib/auth-server';
import { canManageKategori } from '@/server/services/kategori';

import { KategoriCreateForm } from './KategoriCreateForm';

export default async function TambahKategoriPage() {
  const session = await getServerSession();
  if (!session?.user || !canManageKategori(session.user.role)) {
    redirect('/dashboard');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Tambah Kategori Pelanggan</h1>
        <p className="text-muted-foreground">
          Buat kategori untuk mengelompokkan pelanggan dan menjadi dasar pengaturan tarif.
        </p>
      </div>
      <KategoriCreateForm />
    </div>
  );
}
