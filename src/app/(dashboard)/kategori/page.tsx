import { Tag, Plus, Search, Edit, Eye } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DataTable } from '@/components/ui/server-data-table';
import { getServerSession } from '@/lib/auth-server';
import { formatWIB } from '@/lib/wib';
import { listKategoriAction } from '@/server/actions/kategori-list';
import { canAccessDashboard } from '@/server/auth/page-access';
import { canManageKategori } from '@/server/services/kategori';

const PAGE_SIZE = 25;

export default async function KategoriPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string }>;
}) {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) {
    redirect('/dashboard');
  }

  const { page = '1', search = '' } = await searchParams;
  const currentPage = parseInt(page, 10);

  const result = await listKategoriAction({
    page: currentPage,
    pageSize: PAGE_SIZE,
    search: search || undefined,
  });

  if ('error' in result) {
    redirect('/dashboard');
  }

  const { rows: kategoriResult, total } = result;
  const canManage = canManageKategori(session.user.role);

  const columns = [
    {
      key: 'kode',
      header: 'Kode',
      render: (row: (typeof kategoriResult)[0]) => (
        <span className="font-mono text-sm">{row.kode}</span>
      ),
    },
    {
      key: 'nama',
      header: 'Nama Kategori',
      render: (row: (typeof kategoriResult)[0]) => (
        <div>
          <p className="font-medium">{row.nama}</p>
          {row.deskripsi && (
            <p className="line-clamp-1 text-xs text-muted-foreground">{row.deskripsi}</p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: (typeof kategoriResult)[0]) => (
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${row.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}
        >
          {row.isActive ? 'Aktif' : 'Nonaktif'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Dibuat',
      render: (row: (typeof kategoriResult)[0]) =>
        formatWIB(new Date(row.createdAt), 'dd MMM yyyy'),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (row: (typeof kategoriResult)[0]) => (
        <div className="flex items-center gap-2">
          <Link
            href={`/kategori/${row.id}`}
            className="btn btn-sm btn-ghost hover:text-primary"
            title="Lihat detail"
          >
            <Eye className="size-4" />
          </Link>
          {canManage && (
            <Link
              href={`/kategori/${row.id}/edit`}
              className="btn btn-sm btn-ghost hover:text-primary"
              title="Edit"
            >
              <Edit className="size-4" />
            </Link>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Manajemen Kategori Pelanggan</h1>
          <p className="text-muted-foreground">Kelola kategori pelanggan untuk penentuan tarif</p>
        </div>
        {canManage && (
          <Link
            href="/kategori/tambah"
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus className="mr-2 size-4" />
            Tambah Kategori
          </Link>
        )}
      </div>

      <Card>
        <CardContent className="pt-6">
          <form className="flex flex-col gap-4 md:flex-row md:items-end" method="GET">
            <div className="flex-1">
              <Label htmlFor="search" className="sr-only">
                Cari
              </Label>
              <Input
                id="search"
                name="search"
                placeholder="Cari kode, nama, atau deskripsi..."
                defaultValue={search}
                className="max-w-xs"
              />
            </div>
            <Button type="submit" className="w-full md:w-auto">
              <Search className="mr-2 size-4" />
              Cari
            </Button>
            {search && (
              <a href="/kategori" className="btn btn-outline w-full md:w-auto">
                Reset
              </a>
            )}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Tag className="size-5" />
            Daftar Kategori ({total})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={kategoriResult}
            keyExtractor={(row) => row.id}
            pagination={{
              page: currentPage,
              pageSize: PAGE_SIZE,
              total,
              getPageHref: (newPage) => {
                const params = new URLSearchParams();
                params.set('page', newPage.toString());
                if (search) params.set('search', search);
                return `/kategori?${params.toString()}`;
              },
            }}
            emptyMessage="Belum ada kategori"
          />
        </CardContent>
      </Card>
    </div>
  );
}
