import { ArrowLeft, Edit } from 'lucide-react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerSession } from '@/lib/auth-server';
import { maskEncryptedNIK } from '@/lib/crypto';
import { UserRole } from '@/lib/domain';
import { formatWIB } from '@/lib/wib';
import { canAccessDashboard, getUserWilayahId, isFieldOfficer } from '@/server/auth/page-access';
import { canManagePelanggan, getPelangganById } from '@/server/services/pelanggan';
import { getPelangganIdForUser } from '@/server/services/portal-warga';

import { LayananPelangganForm } from './LayananPelangganForm';

export default async function DetailPelangganPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) redirect('/dashboard');
  const { id } = await params;
  const pelanggan = await getPelangganById(id);
  if (!pelanggan) notFound();

  const wilayahScope = getUserWilayahId(session.user);
  if (isFieldOfficer(session.user)) {
    if (!wilayahScope || pelanggan.wilayahId !== wilayahScope) {
      notFound();
    }
  }
  if (session.user.role === UserRole.WARGA) {
    const ownPelangganId = await getPelangganIdForUser(session.user.id);
    if (!ownPelangganId || ownPelangganId !== pelanggan.id) notFound();
  }

  const canEdit = canManagePelanggan(session.user.role);
  const nikMasked = maskEncryptedNIK({
    ciphertext: pelanggan.nikEncrypted,
    iv: pelanggan.nikIv,
    authTag: pelanggan.nikAuthTag,
    keyVersion: pelanggan.nikKeyVersion,
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Detail Pelanggan</h1>
          <p className="text-muted-foreground">
            Data identitas, kontak, dan klasifikasi pelanggan.
          </p>
        </div>
        {canEdit && (
          <Link
            href={`/pelanggan/${id}/edit`}
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Edit className="mr-2 size-4" />
            Edit Data
          </Link>
        )}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>
            {pelanggan.nama} · {pelanggan.nomorPelanggan}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <div>
            <p className="text-sm text-muted-foreground">Nomor Pelanggan</p>
            <p className="font-mono">{pelanggan.nomorPelanggan}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Nama</p>
            <p>{pelanggan.nama}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">NIK</p>
            <p>{nikMasked}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Nomor Telepon</p>
            <p>{pelanggan.noTelp || 'Belum diisi'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Email</p>
            <p>{pelanggan.email || 'Belum diisi'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Alamat</p>
            <p>{pelanggan.alamat}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">RT / RW</p>
            <p>
              {pelanggan.rt} / {pelanggan.rw}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Wilayah</p>
            <p>
              {pelanggan.wilayahNama ?? 'Tidak diketahui'} ({pelanggan.wilayahKode ?? '-'})
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Kategori</p>
            <p>{pelanggan.kategoriNama ?? 'Tidak diketahui'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Status</p>
            <p className="capitalize">{pelanggan.status}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Terdaftar</p>
            <p>{formatWIB(pelanggan.createdAt, 'dd MMM yyyy HH:mm')}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Terakhir diperbarui</p>
            <p>{formatWIB(pelanggan.updatedAt, 'dd MMM yyyy HH:mm')}</p>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Status dan Aktivasi Layanan</CardTitle>
        </CardHeader>
        <CardContent>
          <LayananPelangganForm
            pelangganId={pelanggan.id}
            status={pelanggan.statusLayanan}
            tanggalMulaiLayanan={pelanggan.tanggalMulaiLayanan?.toISOString().slice(0, 10) ?? ''}
            tanggalMulaiPenagihan={
              pelanggan.tanggalMulaiPenagihan?.toISOString().slice(0, 10) ?? ''
            }
            canManage={canEdit}
          />
          {pelanggan.layananDiaktifkanPada ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Aktivasi terakhir: {formatWIB(pelanggan.layananDiaktifkanPada, 'dd MMM yyyy HH:mm')}
            </p>
          ) : null}
        </CardContent>
      </Card>
      <Link
        href="/pelanggan"
        className="inline-flex h-10 items-center justify-center rounded-md border border-input px-4 text-sm font-medium hover:bg-accent"
      >
        <ArrowLeft className="mr-2 size-4" />
        Kembali ke Pelanggan
      </Link>
    </div>
  );
}
