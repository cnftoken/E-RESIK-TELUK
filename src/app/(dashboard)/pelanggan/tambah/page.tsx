import { redirect } from 'next/navigation';

import { getServerSession } from '@/lib/auth-server';
import { getKategoriListAction } from '@/server/actions/kategori';
import { getWilayahListAction } from '@/server/actions/wilayah';
import { canManagePelanggan } from '@/server/services/pelanggan';

import { PelangganForm } from '../PelangganForm';

export default async function TambahPelangganPage() {
  const session = await getServerSession();
  if (!session?.user || !canManagePelanggan(session.user.role)) redirect('/dashboard');

  const [wilayahResult, kategoriResult] = await Promise.all([
    getWilayahListAction({ page: 1, pageSize: 1000, isActive: true }),
    getKategoriListAction({ page: 1, pageSize: 1000, isActive: true }),
  ]);
  if ('error' in wilayahResult || 'error' in kategoriResult) redirect('/dashboard');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Tambah Pelanggan</h1>
        <p className="text-muted-foreground">
          Buat data pelanggan beserta akun login. Setelah disimpan, tetapkan password baru melalui
          manajemen pengguna setelah verifikasi identitas.
        </p>
      </div>
      <PelangganForm
        mode="create"
        wilayah={wilayahResult.rows.map(({ id, kode, nama }) => ({ id, kode, nama }))}
        kategori={kategoriResult.rows.map(({ id, kode, nama }) => ({ id, kode, nama }))}
      />
    </div>
  );
}
