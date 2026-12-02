import { notFound, redirect } from 'next/navigation';

import { getServerSession } from '@/lib/auth-server';
import { maskEncryptedNIK } from '@/lib/crypto';
import { getKategoriListAction } from '@/server/actions/kategori';
import { getPelangganDetailAction } from '@/server/actions/pelanggan';
import { getWilayahListAction } from '@/server/actions/wilayah';
import { canManagePelanggan } from '@/server/services/pelanggan';

import { PelangganForm } from '../../PelangganForm';

export default async function EditPelangganPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession();
  if (!session?.user || !canManagePelanggan(session.user.role)) redirect('/dashboard');
  const { id } = await params;

  const [pelanggan, wilayahResult, kategoriResult] = await Promise.all([
    getPelangganDetailAction(id),
    getWilayahListAction({ page: 1, pageSize: 1000 }),
    getKategoriListAction({ page: 1, pageSize: 1000, isActive: true }),
  ]);
  if (!pelanggan) notFound();
  if ('error' in wilayahResult || 'error' in kategoriResult) redirect('/pelanggan');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Edit Data Pelanggan</h1>
        <p className="text-muted-foreground">
          Perbarui identitas, alamat, wilayah, kategori, dan kontak pelanggan.
        </p>
      </div>
      <PelangganForm
        mode="edit"
        initialData={{
          id: pelanggan.id,
          userId: pelanggan.userId,
          nomorPelanggan: pelanggan.nomorPelanggan,
          nama: pelanggan.nama,
          alamat: pelanggan.alamat,
          rt: pelanggan.rt,
          rw: pelanggan.rw,
          wilayahId: pelanggan.wilayahId,
          kategoriId: pelanggan.kategoriId,
          noTelp: pelanggan.noTelp,
          email: pelanggan.email,
          status: pelanggan.status,
          nikLast4: maskEncryptedNIK({
            ciphertext: pelanggan.nikEncrypted,
            iv: pelanggan.nikIv,
            authTag: pelanggan.nikAuthTag,
            keyVersion: pelanggan.nikKeyVersion,
          }).slice(-4),
        }}
        wilayah={wilayahResult.rows
          .filter((item) => item.isActive || item.id === pelanggan.wilayahId)
          .map(({ id, kode, nama }) => ({ id, kode, nama }))}
        kategori={kategoriResult.rows.map(({ id, kode, nama }) => ({ id, kode, nama }))}
      />
    </div>
  );
}
