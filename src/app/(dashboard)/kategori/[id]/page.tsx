import { ArrowLeft, Edit } from 'lucide-react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerSession } from '@/lib/auth-server';
import { formatWIB } from '@/lib/wib';
import { canAccessDashboard } from '@/server/auth/page-access';
import { getKategoriById } from '@/server/services/kategori';
import { canManageKategori } from '@/server/services/kategori';

export default async function DetailKategoriPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) redirect('/dashboard');
  const { id } = await params;
  const kategori = await getKategoriById(id);
  if (!kategori) notFound();
  const canManage = canManageKategori(session.user.role);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Detail Kategori</h1>
          <p className="text-muted-foreground">Informasi kategori pelanggan.</p>
        </div>
        {canManage && (
          <Link
            href={`/kategori/${id}/edit`}
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Edit className="mr-2 size-4" />
            Edit Kategori
          </Link>
        )}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>
            {kategori.kode} · {kategori.nama}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <div>
            <p className="text-sm text-muted-foreground">Kode</p>
            <p className="font-mono">{kategori.kode}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Nama</p>
            <p>{kategori.nama}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-sm text-muted-foreground">Deskripsi</p>
            <p>{kategori.deskripsi || 'Tidak ada deskripsi'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Status</p>
            <p>{kategori.isActive ? 'Aktif' : 'Nonaktif'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Dibuat</p>
            <p>{formatWIB(kategori.createdAt, 'dd MMM yyyy HH:mm')}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Diperbarui</p>
            <p>{formatWIB(kategori.updatedAt, 'dd MMM yyyy HH:mm')}</p>
          </div>
        </CardContent>
      </Card>
      <Link
        href="/kategori"
        className="inline-flex h-10 items-center justify-center rounded-md border border-input px-4 text-sm font-medium hover:bg-accent"
      >
        <ArrowLeft className="mr-2 size-4" />
        Kembali ke Kategori
      </Link>
    </div>
  );
}
