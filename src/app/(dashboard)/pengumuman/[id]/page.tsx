import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerSession } from '@/lib/auth-server';
import { PengumumanJenis } from '@/lib/domain';
import { STATUS_LABELS } from '@/lib/domain/labels';
import { formatWIB } from '@/lib/wib';
import { archivePengumumanAction, publishPengumumanAction } from '@/server/actions/pengumuman';
import { canWritePengumuman, getAllowedPengumumanJenis } from '@/server/auth/page-access';
import { getPengumuman } from '@/server/services/pengumuman';

export default async function PengumumanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession();
  if (!session?.user || !canWritePengumuman(session.user)) {
    redirect('/dashboard');
  }

  const { id } = await params;
  const row = await getPengumuman(id);
  if (
    !row ||
    !getAllowedPengumumanJenis(session.user).includes(row.jenis as PengumumanJenis)
  ) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/pengumuman" className="text-sm text-primary hover:underline">
          ← Kembali ke daftar
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-3">
            {row.judul}
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal">
              {STATUS_LABELS[row.jenis] ?? row.jenis}
            </span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal">
              {row.archived ? 'Diarsipkan' : row.isPublished ? 'Terbit' : 'Draf'}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm whitespace-pre-wrap">{row.konten}</p>

          <dl className="grid gap-2 text-sm md:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Prioritas</dt>
              <dd>{row.prioritas}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Diterbitkan pada</dt>
              <dd>{row.publishedAt ? formatWIB(row.publishedAt, 'dd MMM yyyy HH:mm') : '—'}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Kedaluwarsa</dt>
              <dd>{row.expiredAt ? formatWIB(row.expiredAt, 'dd MMM yyyy HH:mm') : '—'}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Target</dt>
              <dd>
                {row.targetWilayahId
                  ? `Wilayah ${row.targetWilayahId.slice(0, 8)}`
                  : 'Semua Wilayah'}
                {' · '}
                {row.targetKategoriId
                  ? `Kategori ${row.targetKategoriId.slice(0, 8)}`
                  : 'Semua Kategori'}
              </dd>
            </div>
          </dl>

          {!row.archived ? (
            <div className="flex flex-wrap gap-2 pt-2">
              {!row.isPublished ? (
                <form action={publishPengumumanAction.bind(null, row.id)}>
                  <Button type="submit" className="btn btn-primary">
                    Terbitkan
                  </Button>
                </form>
              ) : null}
              <form action={archivePengumumanAction.bind(null, row.id)}>
                <Button type="submit" variant="destructive" className="btn btn-destructive">
                  Arsipkan
                </Button>
              </form>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
