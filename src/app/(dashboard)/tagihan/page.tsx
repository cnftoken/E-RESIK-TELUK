import { FileText, Plus, Search, Eye, Download } from 'lucide-react';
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
import { Permission, TagihanStatus } from '@/lib/domain';
import { getStatusLabel } from '@/lib/domain/labels';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';
import { listTagihanAction } from '@/server/actions/tagihan-list';
import { userHasPermission } from '@/server/auth/access';
import { canViewTagihan } from '@/server/auth/page-access';

const PAGE_SIZE = 25;

export default async function TagihanPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string; status?: string; periode?: string }>;
}) {
  const session = await getServerSession();
  if (!session?.user || !canViewTagihan(session.user)) {
    redirect('/dashboard');
  }

  const { page = '1', search = '', status = '', periode = '' } = await searchParams;
  const currentPage = parseInt(page, 10);

  const result = await listTagihanAction({
    page: currentPage,
    pageSize: PAGE_SIZE,
    search: search || undefined,
    status: status || undefined,
    periode: periode || undefined,
  });

  if ('error' in result) {
    redirect('/dashboard');
  }

  const { rows: tagihanResult, total, allPeriodes } = result;
  const canGenerateTagihan = userHasPermission(session.user, Permission.TAGIHAN_GENERATE);
  const canCreateDraft = userHasPermission(session.user, Permission.TAGIHAN_GENERATE);

  const statusOptions = [
    { value: 'draft', label: 'Draf' },
    { value: 'terbit', label: 'Terbit' },
    { value: 'sebagian', label: 'Sebagian' },
    { value: 'lunas', label: 'Lunas' },
    { value: 'dibatalkan', label: 'Dibatalkan' },
  ];

  const columns = [
    {
      key: 'nomorTagihan',
      header: 'Nomor Tagihan',
      render: (row: (typeof tagihanResult)[0]) => (
        <span className="font-mono text-sm">{row.nomorTagihan}</span>
      ),
    },
    {
      key: 'pelanggan',
      header: 'Pelanggan',
      render: (row: (typeof tagihanResult)[0]) => (
        <div>
          <p className="font-medium">{row.pelangganNama}</p>
          <p className="text-xs text-muted-foreground">{row.pelangganKode}</p>
        </div>
      ),
    },
    {
      key: 'wilayah',
      header: 'Wilayah',
      render: (row: (typeof tagihanResult)[0]) => (
        <span className="text-sm">{row.wilayahNama || '-'}</span>
      ),
    },
    {
      key: 'tarif',
      header: 'Tarif',
      render: (row: (typeof tagihanResult)[0]) => <span className="text-sm">{row.tarifNama}</span>,
    },
    {
      key: 'periode',
      header: 'Periode',
      render: (row: (typeof tagihanResult)[0]) => <span className="font-mono">{row.periode}</span>,
    },
    {
      key: 'nominal',
      header: 'Nominal',
      render: (row: (typeof tagihanResult)[0]) => (
        <span className="text-right font-mono">{formatRupiah(row.nominal)}</span>
      ),
      className: 'text-right',
    },
    {
      key: 'dibayar',
      header: 'Dibayar',
      render: (row: (typeof tagihanResult)[0]) => (
        <span className="text-right font-mono">{formatRupiah(row.dibayar)}</span>
      ),
      className: 'text-right',
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: (typeof tagihanResult)[0]) => (
        <StatusBadge status={row.status as TagihanStatus} />
      ),
    },
    {
      key: 'jatuhTempo',
      header: 'Jatuh Tempo',
      render: (row: (typeof tagihanResult)[0]) =>
        formatWIB(new Date(row.jatuhTempo), 'dd MMM yyyy'),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (row: (typeof tagihanResult)[0]) => (
        <div className="flex items-center gap-2">
          <Link
            href={`/tagihan/${row.id}`}
            className="btn btn-sm btn-ghost hover:text-primary"
            title="Lihat detail"
          >
            <Eye className="size-4" />
          </Link>
          {(row.status === 'terbit' || row.status === 'sebagian') &&
          userHasPermission(session.user, Permission.PEMBAYARAN_CATAT) ? (
            <Link
              href={`/pembayaran/tambah?pelanggan=${row.pelangganId}`}
              className="btn btn-sm btn-ghost hover:text-green-600"
              title="Bayar"
            >
              <FileText className="size-4 text-green-600" />
            </Link>
          ) : null}
          <Link
            href={`/tagihan/${row.id}/kuitansi`}
            className="btn btn-sm btn-ghost hover:text-primary"
            title="Kuitansi"
          >
            <Download className="size-4" />
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Manajemen Tagihan</h1>
          <p className="text-muted-foreground">
            Kelola tagihan retribusi per pelanggan per periode
          </p>
        </div>
        <div className="flex gap-2">
          {canGenerateTagihan && (
            <Link href="/tagihan/generate" className="btn btn-primary">
              <Plus className="mr-2 size-4" />
              Generate Tagihan
            </Link>
          )}
          {canCreateDraft && (
            <Link href="/tagihan/draft" className="btn btn-outline">
              <Plus className="mr-2 size-4" />
              Buat Draf
            </Link>
          )}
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
                placeholder="Cari nomor tagihan, nama, atau kode pelanggan..."
                defaultValue={search}
                className="max-w-xs"
              />
            </div>
            <div className="w-full md:w-48">
              <Label htmlFor="periode" className="sr-only">
                Periode
              </Label>
              <Select name="periode" defaultValue={periode}>
                <SelectTrigger>
                  <SelectValue placeholder="Semua Periode" />
                </SelectTrigger>
                <SelectContent>
                  {allPeriodes.map((p) => (
                    <SelectItem key={p.periode} value={p.periode}>
                      {p.periode}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-full md:w-56">
              <Label htmlFor="status" className="sr-only">
                Filter Status
              </Label>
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
            <Button type="submit" className="w-full md:w-auto">
              <Search className="mr-2 size-4" />
              Filter
            </Button>
            {(search || status || periode) && (
              <a href="/tagihan" className="btn btn-outline w-full md:w-auto">
                Reset
              </a>
            )}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="size-5" />
            Daftar Tagihan ({total})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={tagihanResult}
            keyExtractor={(row) => row.id}
            pagination={{
              page: currentPage,
              pageSize: PAGE_SIZE,
              total,
              getPageHref: (newPage) => {
                const params = new URLSearchParams();
                params.set('page', newPage.toString());
                if (search) params.set('search', search);
                if (status) params.set('status', status);
                if (periode) params.set('periode', periode);
                return `/tagihan?${params.toString()}`;
              },
            }}
            emptyMessage="Belum ada tagihan"
          />
        </CardContent>
      </Card>
    </div>
  );
}

function StatusBadge({ status }: { status: TagihanStatus }) {
  const colors: Record<TagihanStatus, string> = {
    [TagihanStatus.DRAFT]: 'bg-slate-100 text-slate-800',
    [TagihanStatus.TERBIT]: 'bg-red-100 text-red-800',
    [TagihanStatus.SEBAGIAN]: 'bg-yellow-100 text-yellow-800',
    [TagihanStatus.LUNAS]: 'bg-green-100 text-green-800',
    [TagihanStatus.DIBATALKAN]: 'bg-slate-100 text-slate-800',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[status]}`}
    >
      {getStatusLabel(status)}
    </span>
  );
}
