import { ArrowLeft, Edit } from 'lucide-react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerSession } from '@/lib/auth-server';
import { formatWIB } from '@/lib/wib';
import { canAccessDashboard } from '@/server/auth/page-access';
import { canManageWilayah, getWilayahById } from '@/server/services/wilayah';

export default async function DetailWilayahPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) redirect('/dashboard');
  const { id } = await params;
  const wilayah = await getWilayahById(id);
  if (!wilayah) notFound();

  const canManage = canManageWilayah(session.user.role);
  const parent = wilayah.parentId ? await getWilayahById(wilayah.parentId) : null;
  const levelName = wilayah.level === 1 ? 'RW' : wilayah.level === 2 ? 'RT' : 'Blok';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Detail Wilayah</h1>
          <p className="text-muted-foreground">Informasi lengkap wilayah dan hierarkinya.</p>
        </div>
        {canManage && (
          <Link
            href={`/wilayah/${id}/edit`}
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Edit className="mr-2 size-4" />
            Edit Wilayah
          </Link>
        )}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>
            {wilayah.kode} · {wilayah.nama}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <div>
            <p className="text-sm text-muted-foreground">Kode</p>
            <p className="font-mono">{wilayah.kode}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Nama</p>
            <p>{wilayah.nama}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Tingkat</p>
            <p>
              {levelName} (Level {wilayah.level})
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Wilayah Induk</p>
            <p>{parent ? `${parent.kode} · ${parent.nama}` : 'Tidak ada (wilayah RW)'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Status</p>
            <p>{wilayah.isActive ? 'Aktif' : 'Nonaktif'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Dibuat</p>
            <p>{formatWIB(wilayah.createdAt, 'dd MMM yyyy HH:mm')}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Terakhir diperbarui</p>
            <p>{formatWIB(wilayah.updatedAt, 'dd MMM yyyy HH:mm')}</p>
          </div>
        </CardContent>
      </Card>
      <Link
        href="/wilayah"
        className="inline-flex h-10 items-center justify-center rounded-md border border-input px-4 text-sm font-medium hover:bg-accent"
      >
        <ArrowLeft className="mr-2 size-4" />
        Kembali ke Wilayah
      </Link>
    </div>
  );
}
