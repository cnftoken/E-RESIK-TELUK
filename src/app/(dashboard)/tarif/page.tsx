import { eq, ilike, or, desc, count, sql } from 'drizzle-orm';
import { Tag, Plus, Search, Edit, Eye, CheckCircle, XCircle, History } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { db } from '@/db';
import { tarif, kategori } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { TarifStatus } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';
import { canAccessDashboard } from '@/server/auth/page-access';

const PAGE_SIZE = 25;

export default async function TarifPage(
  searchParams: Promise<{ page?: string; search?: string; status?: string }>
) {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) {
    redirect('/dashboard');
  }

  const { page = '1', search = '', status = '' } = await searchParams;
  const currentPage = parseInt(page, 10);
  const offset = (currentPage - 1) * PAGE_SIZE;

  const conditions = [];
  if (search) {
    conditions.push(
      or(
        ilike(tarif.nama, `%${search}%`),
        ilike(tarif.kode, `%${search}%`),
        ilike(tarif.catatan ?? '', `%${search}%`)
      )
    );
  }
  if (status) {
    conditions.push(eq(tarif.status, status as TarifStatus));
  }
  const whereClause =
    conditions.length > 0
      ? conditions.reduce((acc, c) => (acc ? sql`${acc} AND ${c}` : c))
      : undefined;

  const [tarifResult, totalResult] = await Promise.all([
    db
      .select({
        id: tarif.id,
        kode: tarif.kode,
        nama: tarif.nama,
        kategoriId: tarif.kategoriId,
        nominal: tarif.nominal,
        status: tarif.status,
        berlakuMulai: tarif.berlakuMulai,
        berlakuSampai: tarif.berlakuSampai,
        approvedBy: tarif.approvedBy,
        approvedAt: tarif.approvedAt,
        catatan: tarif.catatan,
        createdAt: tarif.createdAt,
        kategoriNama: kategori.nama,
        kategoriKode: kategori.kode,
      })
      .from(tarif)
      .leftJoin(kategori, eq(tarif.kategoriId, kategori.id))
      .where(whereClause)
      .orderBy(desc(tarif.createdAt))
      .limit(PAGE_SIZE)
      .offset(offset),
    db.select({ count: count() }).from(tarif).where(whereClause),
  ]);

  const total = totalResult[0]?.count ?? 0;

  const statusOptions = [
    { value: '', label: 'Semua Status' },
    { value: 'DRAFT', label: 'Draft' },
    { value: 'MENUNGGU_PERSETUJUAN', label: 'Menunggu Persetujuan' },
    { value: 'disetujui', label: 'Disetujui' },
    { value: 'DITOLAK', label: 'Ditolak' },
    { value: 'TIDAK_AKTIF', label: 'Tidak Aktif' },
  ];

  const columns = [
    {
      key: 'kode',
      header: 'Kode',
      render: (row: (typeof tarifResult)[0]) => (
        <span className="font-mono text-sm">{row.kode}</span>
      ),
    },
    {
      key: 'nama',
      header: 'Nama Tarif',
      render: (row: (typeof tarifResult)[0]) => (
        <div>
          <p className="font-medium">{row.nama}</p>
          {row.catatan && (
            <p className="line-clamp-1 text-xs text-muted-foreground">{row.catatan}</p>
          )}
        </div>
      ),
    },
    {
      key: 'kategori',
      header: 'Kategori',
      render: (row: (typeof tarifResult)[0]) => (
        <span className="text-sm">
          {row.kategoriNama} ({row.kategoriKode})
        </span>
      ),
    },
    {
      key: 'nominal',
      header: 'Nominal',
      render: (row: (typeof tarifResult)[0]) => (
        <span className="text-right font-mono">{formatRupiah(row.nominal)}</span>
      ),
      className: 'text-right',
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: (typeof tarifResult)[0]) => <StatusBadge status={row.status as TarifStatus} />,
    },
    {
      key: 'berlaku',
      header: 'Periode Berlaku',
      render: (row: (typeof tarifResult)[0]) => (
        <div className="text-sm">
          <p>Mulai: {formatWIB(new Date(row.berlakuMulai), 'dd MMM yyyy')}</p>
          {row.berlakuSampai && (
            <p className="text-muted-foreground">
              Sampai: {formatWIB(new Date(row.berlakuSampai), 'dd MMM yyyy')}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'createdAt',
      header: 'Dibuat',
      render: (row: (typeof tarifResult)[0]) =>
        formatWIB(new Date(row.createdAt), 'dd MMM yyyy HH:mm'),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (row: (typeof tarifResult)[0]) => (
        <div className="flex items-center gap-2">
          <Link
            href={`/tarif/${row.id}`}
            className="btn btn-sm btn-ghost hover:text-primary"
            title="Lihat detail"
          >
            <Eye className="size-4" />
          </Link>
          <Link
            href={`/tarif/${row.id}/edit`}
            className="btn btn-sm btn-ghost hover:text-primary"
            title="Edit"
          >
            <Edit className="size-4" />
          </Link>
          {row.status === 'MENUNGGU_PERSETUJUAN' && (
            <>
              <button
                className="btn btn-sm btn-ghost hover:text-green-600"
                title="Setujui"
                onClick={() => confirmAction(row.id, 'setujui', 'Setujui tarif ini?')}
              >
                <CheckCircle className="size-4 text-green-600" />
              </button>
              <button
                className="btn btn-sm btn-ghost hover:text-red-600"
                title="Tolak"
                onClick={() => confirmAction(row.id, 'tolak', 'Tolak tarif ini? Wajib isi alasan.')}
              >
                <XCircle className="size-4 text-red-600" />
              </button>
            </>
          )}
          <Link
            href={`/tarif/${row.id}/riwayat`}
            className="btn btn-sm btn-ghost hover:text-primary"
            title="Riwayat"
          >
            <History className="size-4" />
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Manajemen Tarif</h1>
          <p className="text-muted-foreground">
            Kelola tarif retribusi per kategori dengan alur persetujuan
          </p>
        </div>
        <Link href="/tarif/tambah" className="btn btn-primary">
          <Plus className="mr-2 size-4" />
          Usulkan Tarif Baru
        </Link>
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
                placeholder="Cari kode, nama, atau catatan..."
                value={search}
                className="max-w-xs"
              />
            </div>
            <div className="w-full md:w-56">
              <Label htmlFor="status" className="sr-only">
                Filter Status
              </Label>
              <select
                id="status"
                name="status"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                value={status}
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
              <a href="/tarif" className="btn btn-outline w-full md:w-auto">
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
            Daftar Tarif ({total})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={tarifResult}
            keyExtractor={(row) => row.id}
            pagination={{
              page: currentPage,
              pageSize: PAGE_SIZE,
              total,
              onPageChange: (newPage) => {
                const params = new URLSearchParams();
                params.set('page', newPage.toString());
                if (search) params.set('search', search);
                if (status) params.set('status', status);
                window.location.href = `/tarif?${params.toString()}`;
              },
            }}
            emptyMessage="Belum ada tarif"
          />
        </CardContent>
      </Card>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    draft: 'bg-gray-100 text-gray-800',
    menunggu_persetujuan: 'bg-yellow-100 text-yellow-800',
    disetujui: 'bg-green-100 text-green-800',
    ditolak: 'bg-red-100 text-red-800',
    tidak_aktif: 'bg-slate-100 text-slate-800',
  };
  const labels: Record<string, string> = {
    draft: 'Draft',
    menunggu_persetujuan: 'Menunggu Persetujuan',
    disetujui: 'Disetujui',
    ditolak: 'Ditolak',
    tidak_aktif: 'Tidak Aktif',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[status] || colors.draft}`}
    >
      {labels[status] || status}
    </span>
  );
}

function confirmAction(id: string, action: 'setujui' | 'tolak', message: string) {
  if (action === 'tolak') {
    const alasan = prompt('Alasan penolakan (wajib):');
    if (!alasan) return;
    window.location.href = `/tarif/${id}/tolak?alasan=${encodeURIComponent(alasan)}`;
  } else {
    if (confirm(message)) {
      window.location.href = `/tarif/${id}/setujui`;
    }
  }
}
