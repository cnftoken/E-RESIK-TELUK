import { Plus, Download, Search } from 'lucide-react';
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
import { Permission, SetoranStatus, UserRole, hasPermission } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';
import { listSetoranAction } from '@/server/actions/setoran-list';

const PAGE_SIZE = 25;

export default async function SetoranPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    search?: string;
    status?: string;
    periode?: string;
    filterPetugasId?: string;
    tanggalDari?: string;
    tanggalSampai?: string;
  }>;
}) {
  const session = await getServerSession();
  if (!session?.user) {
    redirect('/dashboard');
  }
  const canRead = hasPermission(session.user.role as UserRole, Permission.SETORAN_BACA);
  const canSubmit = hasPermission(session.user.role as UserRole, Permission.SETORAN_AJUHKAN);
  const canVerify = hasPermission(session.user.role as UserRole, Permission.SETORAN_VERIFIKASI);
  if (!canRead && !canSubmit && !canVerify) {
    redirect('/dashboard');
  }

  const {
    page = '1',
    search = '',
    status = '',
    periode = '',
    filterPetugasId = '',
    tanggalDari = '',
    tanggalSampai = '',
  } = await searchParams;
  const currentPage = parseInt(page, 10);

  const result = await listSetoranAction({
    page: currentPage,
    pageSize: PAGE_SIZE,
    search: search || undefined,
    status: status || undefined,
    periode: periode || undefined,
    filterPetugasId: filterPetugasId || undefined,
    tanggalDari: tanggalDari || undefined,
    tanggalSampai: tanggalSampai || undefined,
  });

  if ('error' in result) {
    redirect('/dashboard');
  }

  const { rows: setoranResult, total, periodeOptions, petugasOptions } = result;

  const statusOptions = [
    { value: SetoranStatus.DIAJUKAN, label: 'Menunggu' },
    { value: SetoranStatus.DIVERIFIKASI, label: 'Diterima' },
    { value: SetoranStatus.SELISIH, label: 'Selisih' },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Setoran</h1>
          <p className="text-muted-foreground">
            Kelola setoran pembayaran petugas ke kas kelurahan
          </p>
        </div>
        {canSubmit && (
          <Link href="/setoran/tambah" className="btn btn-primary">
            <Plus className="mr-2 size-4" />
            Tambah Setoran
          </Link>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Daftar Setoran</CardTitle>
          <div className="flex items-center gap-2">
            {(canSubmit || canVerify) && (
              <form action="/setoran/export" method="GET" className="flex items-center gap-2">
                <Input type="hidden" name="search" value={search} />
                <Input type="hidden" name="status" value={status} />
                <Input type="hidden" name="periode" value={periode} />
                <Input type="hidden" name="filterPetugasId" value={filterPetugasId} />
                <Input type="hidden" name="tanggalDari" value={tanggalDari} />
                <Input type="hidden" name="tanggalSampai" value={tanggalSampai} />
                <Button type="submit" variant="outline" size="sm">
                  <Download className="mr-2 size-4" />
                  Ekspor CSV
                </Button>
              </form>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <form method="GET" className="mb-4 flex flex-col gap-4 sm:flex-row">
            <div className="flex-1">
              <Label htmlFor="search" className="sr-only">
                Cari
              </Label>
              <Input
                id="search"
                placeholder="Cari nomor setoran, nama petugas..."
                defaultValue={search}
                name="search"
              />
            </div>
            <div className="w-48">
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
            <div className="w-44">
              <Label htmlFor="tanggalDari" className="sr-only">
                Tanggal dari
              </Label>
              <Input
                id="tanggalDari"
                name="tanggalDari"
                type="date"
                defaultValue={tanggalDari}
                aria-label="Tanggal dari"
              />
            </div>
            <div className="w-44">
              <Label htmlFor="tanggalSampai" className="sr-only">
                Tanggal sampai
              </Label>
              <Input
                id="tanggalSampai"
                name="tanggalSampai"
                type="date"
                defaultValue={tanggalSampai}
                aria-label="Tanggal sampai"
              />
            </div>
            {canVerify && (
              <div className="w-52">
                <Select name="filterPetugasId" defaultValue={filterPetugasId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Semua Petugas" />
                  </SelectTrigger>
                  <SelectContent>
                    {petugasOptions.map((petugas) => (
                      <SelectItem key={petugas.id} value={petugas.id}>
                        {petugas.nama ?? 'Pengguna tidak tersedia'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="w-48">
              <Select name="periode" defaultValue={periode}>
                <SelectTrigger>
                  <SelectValue placeholder="Periode" />
                </SelectTrigger>
                <SelectContent>
                  {periodeOptions.map((p) => (
                    <SelectItem key={p.periode} value={p.periode}>
                      {p.periode}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit">
              <Search className="mr-2 size-4" />
              Cari
            </Button>
            {(search || status || periode || filterPetugasId || tanggalDari || tanggalSampai) && (
              <a href="/setoran" className="btn btn-outline">
                Reset
              </a>
            )}
          </form>

          <DataTable
            columns={[
              {
                key: 'nomorSetoran',
                header: 'Nomor Setoran',
                render: (row) => (
                  <Link
                    href={`/setoran/${row.id}`}
                    className="font-mono text-primary hover:underline"
                  >
                    {row.nomorSetoran}
                  </Link>
                ),
              },
              {
                key: 'periode',
                header: 'Periode',
              },
              {
                key: 'petugasNama',
                header: 'Petugas',
              },
              {
                key: 'totalNominal',
                header: 'Total Nominal',
                render: (row) => (
                  <div className="text-right font-mono">{formatRupiah(row.totalNominal)}</div>
                ),
                className: 'text-right',
              },
              {
                key: 'totalDisetor',
                header: 'Total Disetor',
                render: (row) => (
                  <div className="text-right font-mono">
                    {row.totalDisetor === null ? '-' : formatRupiah(row.totalDisetor)}
                  </div>
                ),
                className: 'text-right',
              },
              {
                key: 'selisih',
                header: 'Selisih',
                render: (row) => (
                  <div className="text-right font-mono">
                    {row.totalDisetor === null
                      ? '-'
                      : formatRupiah(row.totalDisetor - row.totalNominal)}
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
                    [SetoranStatus.DIAJUKAN]: 'bg-yellow-100 text-yellow-800',
                    [SetoranStatus.DIVERIFIKASI]: 'bg-green-100 text-green-800',
                    [SetoranStatus.SELISIH]: 'bg-red-100 text-red-800',
                  };
                  return (
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[status] || 'bg-gray-100 text-gray-800'}`}
                    >
                      {status}
                    </span>
                  );
                },
              },
              {
                key: 'disetorPada',
                header: 'Disetor Pada',
                render: (row) => (row.disetorPada ? formatWIB(row.disetorPada) : '-'),
              },
              {
                key: 'diverifikasiPada',
                header: 'Diverifikasi Pada',
                render: (row) => (row.diverifikasiPada ? formatWIB(row.diverifikasiPada) : '-'),
              },
            ]}
            data={setoranResult}
            keyExtractor={(row) => row.id}
            pagination={{
              page: currentPage,
              pageSize: PAGE_SIZE,
              total,
              getPageHref: (page) => {
                const params = new URLSearchParams({ page: page.toString() });
                if (search) params.set('search', search);
                if (status) params.set('status', status);
                if (periode) params.set('periode', periode);
                if (filterPetugasId) params.set('filterPetugasId', filterPetugasId);
                if (tanggalDari) params.set('tanggalDari', tanggalDari);
                if (tanggalSampai) params.set('tanggalSampai', tanggalSampai);
                return `/setoran?${params.toString()}`;
              },
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
