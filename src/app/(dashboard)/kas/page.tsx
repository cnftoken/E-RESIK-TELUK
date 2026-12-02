import { FileText, Plus, Lock, Search, Unlock } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DataTable } from '@/components/ui/server-data-table';
import { getServerSession } from '@/lib/auth-server';
import { BukuKasStatus } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';
import { listBukuKasAction } from '@/server/actions/buku-kas-list';
import { canViewBukuKas, canWriteKas } from '@/server/auth/page-access';

const PAGE_SIZE = 25;

export default async function KasPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string; status?: string }>;
}) {
  const session = await getServerSession();
  if (!session?.user || !canViewBukuKas(session.user)) {
    redirect('/dashboard');
  }

  const { page = '1', search = '', status = '' } = await searchParams;
  const currentPage = parseInt(page, 10);

  const result = await listBukuKasAction({
    page: currentPage,
    pageSize: PAGE_SIZE,
    search: search || undefined,
    status: status || undefined,
  });

  if ('error' in result) {
    redirect('/dashboard');
  }

  const { rows: bukuKasResult, total } = result;

  const statusOptions = [
    { value: BukuKasStatus.DRAFT, label: 'Draft' },
    { value: BukuKasStatus.DITUTUP, label: 'Ditutup' },
    { value: BukuKasStatus.DIBUKA_KEMBALI, label: 'Dibuka Kembali' },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Buku Kas</h1>
          <p className="text-muted-foreground">Kelola buku kas kelurahan per periode</p>
        </div>
        {canWriteKas(session.user) && (
          <Link href="/kas/tambah" className="btn btn-primary">
            <Plus className="mr-2 size-4" />
            Tambah Periode
          </Link>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Daftar Buku Kas</CardTitle>
        </CardHeader>
        <CardContent>
          <form method="GET" className="mb-4 flex flex-col gap-4 sm:flex-row">
            <div className="flex-1">
              <Label htmlFor="search" className="sr-only">
                Cari
              </Label>
              <Input
                id="search"
                placeholder="Cari periode (YYYY-MM)..."
                defaultValue={search}
                name="search"
              />
            </div>
            <div className="w-56">
              <Select name="status" defaultValue={status}>
                <SelectTrigger>
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit">
              <Search className="mr-2 size-4" />
              Cari
            </Button>
            {(search || status) && (
              <a href="/kas" className="btn btn-outline">
                Reset
              </a>
            )}
          </form>

          <DataTable
            columns={[
              {
                key: 'periode',
                header: 'Periode',
                render: (row) => (
                  <Link href={`/kas/${row.id}`} className="font-mono text-primary hover:underline">
                    {row.periode}
                  </Link>
                ),
              },
              {
                key: 'saldoAwal',
                header: 'Saldo Awal',
                render: (row) => (
                  <div className="text-right font-mono">{formatRupiah(row.saldoAwal)}</div>
                ),
                className: 'text-right',
              },
              {
                key: 'totalPemasukan',
                header: 'Total Pemasukan',
                render: (row) => (
                  <div className="text-right font-mono text-green-600">
                    {formatRupiah(row.totalPemasukan)}
                  </div>
                ),
                className: 'text-right',
              },
              {
                key: 'totalPengeluaran',
                header: 'Total Pengeluaran',
                render: (row) => (
                  <div className="text-right font-mono text-red-600">
                    {formatRupiah(row.totalPengeluaran)}
                  </div>
                ),
                className: 'text-right',
              },
              {
                key: 'saldoAkhir',
                header: 'Saldo Akhir',
                render: (row) => (
                  <div className="text-right font-mono font-bold">
                    {formatRupiah(row.saldoAkhir)}
                  </div>
                ),
                className: 'text-right',
              },
              {
                key: 'status',
                header: 'Status',
                render: (row) => {
                  const status = row.status as string;
                  const colors: Record<string, string> = {
                    [BukuKasStatus.DRAFT]: 'bg-gray-100 text-gray-800',
                    [BukuKasStatus.DITUTUP]: 'bg-green-100 text-green-800',
                    [BukuKasStatus.DIBUKA_KEMBALI]: 'bg-yellow-100 text-yellow-800',
                  };
                  const icons: Record<string, React.ReactNode> = {
                    [BukuKasStatus.DRAFT]: <FileText className="mr-1 size-3" />,
                    [BukuKasStatus.DITUTUP]: <Lock className="mr-1 size-3" />,
                    [BukuKasStatus.DIBUKA_KEMBALI]: <Unlock className="mr-1 size-3" />,
                  };
                  return (
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[status] || 'bg-gray-100 text-gray-800'}`}
                    >
                      {icons[status]}
                      {status}
                    </span>
                  );
                },
              },
              {
                key: 'ditutupPada',
                header: 'Ditutup Pada',
                render: (row) => (row.ditutupPada ? formatWIB(row.ditutupPada) : '-'),
              },
            ]}
            data={bukuKasResult}
            keyExtractor={(row) => row.id}
            pagination={{
              page: currentPage,
              pageSize: PAGE_SIZE,
              total,
              getPageHref: (page) => {
                const params = new URLSearchParams({ page: page.toString() });
                if (search) params.set('search', search);
                if (status) params.set('status', status);
                return `/kas?${params.toString()}`;
              },
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
