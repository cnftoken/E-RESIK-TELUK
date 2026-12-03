import { Users, Plus, Search, Download, Upload } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getServerSession } from '@/lib/auth-server';
import { PelangganStatus } from '@/lib/domain';
import { STATUS_LABELS } from '@/lib/domain/labels';
import { listPelangganAction } from '@/server/actions/pelanggan-list';
import { canAccessDashboard } from '@/server/auth/page-access';
import { canManagePelanggan } from '@/server/services/pelanggan';

import { PelangganTable, type PelangganRow } from './PelangganTable';

const PAGE_SIZE = 25;

export default async function PelangganPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string; status?: string }>;
}) {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) {
    redirect('/dashboard');
  }

  const { page = '1', search = '', status = '' } = await searchParams;
  const currentPage = parseInt(page, 10);

  const result = await listPelangganAction({
    page: currentPage,
    pageSize: PAGE_SIZE,
    search: search || undefined,
    status: status || undefined,
  });

  if ('error' in result) {
    redirect('/dashboard');
  }

  const { rows: pelangganResult, total } = result;

  const statusOptions = [
    { value: '', label: 'Semua Status' },
    ...Object.values(PelangganStatus).map((value) => ({
      value,
      label: STATUS_LABELS[value] ?? value,
    })),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Manajemen Pelanggan</h1>
          <p className="text-muted-foreground">Kelola data pelanggan retribusi sampah</p>
        </div>
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          {canManagePelanggan(session.user.role) && (
            <Link href="/pelanggan/tambah" className="btn btn-primary">
              <Plus className="mr-2 size-4" />
              Tambah Pelanggan
            </Link>
          )}
          {canManagePelanggan(session.user.role) ? (
            <div className="flex items-center gap-2">
              <a href="/pelanggan/import" className="btn btn-outline">
                <Upload className="mr-2 size-4" />
                Impor CSV
              </a>
              <a
                href={`/pelanggan/export?${search ? `search=${search}&` : ''}${status ? `status=${status}` : ''}`}
                className="btn btn-outline"
              >
                <Download className="mr-2 size-4" />
                Ekspor
              </a>
            </div>
          ) : null}
        </div>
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
                placeholder="Cari nama, nomor, alamat, atau 4 digit NIK..."
                defaultValue={search}
                className="max-w-xs"
              />
            </div>
            <div className="w-full md:w-48">
              <Label htmlFor="status" className="sr-only">
                Filter Status
              </Label>
              <select
                id="status"
                name="status"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none"
                defaultValue={status}
              >
                {statusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" className="w-full md:w-auto">
              <Search className="mr-2 size-4" />
              Filter
            </Button>
            {(search || status) && (
              <a href="/pelanggan" className="btn btn-outline w-full md:w-auto">
                Reset
              </a>
            )}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="size-5" />
            Daftar Pelanggan ({total})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <PelangganTable
            rows={pelangganResult as PelangganRow[]}
            total={total}
            currentPage={currentPage}
            pageSize={PAGE_SIZE}
            search={search}
            status={status}
            canEdit={canManagePelanggan(session.user.role)}
          />
        </CardContent>
      </Card>
    </div>
  );
}
