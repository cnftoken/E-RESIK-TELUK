import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerSession } from '@/lib/auth-server';
import { STATUS_LABELS } from '@/lib/domain/labels';
import { formatWIB } from '@/lib/wib';
import { listKategoriDropdownAction } from '@/server/actions/kategori-list';
import { listPengumumanAction } from '@/server/actions/pengumuman-list';
import { listWilayahDropdownAction } from '@/server/actions/wilayah-list';
import { canWritePengumuman, getAllowedPengumumanJenis } from '@/server/auth/page-access';

import { PengumumanForm } from './PengumumanForm';

const PAGE_SIZE = 25;

export default async function PengumumanPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const session = await getServerSession();
  if (!session?.user || !canWritePengumuman(session.user)) {
    redirect('/dashboard');
  }

  const jenisOptions = getAllowedPengumumanJenis(session.user);
  const { page = '1' } = await searchParams;
  const currentPage = Math.max(1, parseInt(page, 10) || 1);
  const [pengumumanResult, wilayahResult, kategoriResult] = await Promise.all([
    listPengumumanAction({ page: currentPage, pageSize: PAGE_SIZE }),
    listWilayahDropdownAction(),
    listKategoriDropdownAction(),
  ]);

  if ('error' in pengumumanResult || 'error' in wilayahResult || 'error' in kategoriResult) {
    redirect('/dashboard');
  }

  const { rows, total } = pengumumanResult;

  const wilayahList = wilayahResult.wilayah;
  const kategoriList = kategoriResult.kategori;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pengumuman</h1>
        <p className="text-sm text-muted-foreground">
          Kelola pengumuman untuk portal warga. Pengumuman tampil setelah diterbitkan secara manual.
        </p>
      </div>

      <PengumumanForm wilayah={wilayahList} kategori={kategoriList} jenisOptions={jenisOptions} />

      <Card>
        <CardHeader>
          <CardTitle>Daftar Pengumuman</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Belum ada pengumuman. Gunakan formulir di atas untuk membuat.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-2 pr-4">Judul</th>
                    <th className="py-2 pr-4">Jenis</th>
                    <th className="py-2 pr-4">Prioritas</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Dibuat</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-b last:border-0">
                      <td className="py-2 pr-4">
                        <Link
                          href={`/pengumuman/${row.id}`}
                          className="text-primary hover:underline"
                        >
                          {row.judul}
                        </Link>
                      </td>
                      <td className="py-2 pr-4">{STATUS_LABELS[row.jenis] ?? row.jenis}</td>
                      <td className="py-2 pr-4">{row.prioritas}</td>
                      <td className="py-2 pr-4">
                        {row.archived ? 'Diarsipkan' : row.isPublished ? 'Terbit' : 'Draf'}
                      </td>
                      <td className="py-2 pr-4 whitespace-nowrap">
                        {formatWIB(row.createdAt, 'dd MMM yyyy HH:mm')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              Halaman {currentPage} dari {totalPages} · {total} pengumuman
            </span>
            <div className="flex gap-2">
              {currentPage > 1 ? (
                <Link
                  href={`/pengumuman?page=${currentPage - 1}`}
                  className="btn btn-secondary btn-sm"
                >
                  Sebelumnya
                </Link>
              ) : null}
              {currentPage < totalPages ? (
                <Link
                  href={`/pengumuman?page=${currentPage + 1}`}
                  className="btn btn-secondary btn-sm"
                >
                  Berikutnya
                </Link>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
