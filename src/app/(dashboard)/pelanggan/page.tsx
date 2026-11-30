import { eq, ilike, or, desc, count, sql, and } from 'drizzle-orm';
import { Users, Plus, Search, Edit, Eye, Download, Upload, Shield } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { db } from '@/db';
import { pelanggan, wilayah, kategori, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { decryptNIK } from '@/lib/crypto';
import { PelangganStatus } from '@/lib/domain';
import { formatWIB } from '@/lib/wib';
import { canAccessDashboard } from '@/server/auth/page-access';

const PAGE_SIZE = 25;

export default async function PelangganPage(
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
        ilike(pelanggan.nama, `%${search}%`),
        ilike(pelanggan.nomorPelanggan, `%${search}%`),
        ilike(pelanggan.alamat, `%${search}%`),
        sql`${pelanggan.nikEncrypted} LIKE %${search.slice(-4)}%` // Last 4 digits search
      )
    );
  }
  if (status) {
    conditions.push(eq(pelanggan.status, status as PelangganStatus));
  }
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [pelangganResult, totalResult] = await Promise.all([
    db
      .select({
        id: pelanggan.id,
        nomorPelanggan: pelanggan.nomorPelanggan,
        nama: pelanggan.nama,
        nikEncrypted: pelanggan.nikEncrypted,
        nikIv: pelanggan.nikIv,
        nikAuthTag: pelanggan.nikAuthTag,
        nikKeyVersion: pelanggan.nikKeyVersion,
        alamat: pelanggan.alamat,
        rt: pelanggan.rt,
        rw: pelanggan.rw,
        wilayahId: pelanggan.wilayahId,
        kategoriId: pelanggan.kategoriId,
        status: pelanggan.status,
        noTelp: pelanggan.noTelp,
        email: pelanggan.email,
        tanggalDaftar: pelanggan.tanggalDaftar,
        verifiedAt: pelanggan.verifiedAt,
        verifiedBy: pelanggan.verifiedBy,
        createdAt: pelanggan.createdAt,
        wilayahNama: wilayah.nama,
        wilayahKode: wilayah.kode,
        kategoriNama: kategori.nama,
        verifiedByName: users.name,
      })
      .from(pelanggan)
      .leftJoin(wilayah, eq(pelanggan.wilayahId, wilayah.id))
      .leftJoin(kategori, eq(pelanggan.kategoriId, kategori.id))
      .leftJoin(users, eq(pelanggan.verifiedBy, users.id))
      .where(whereClause)
      .orderBy(desc(pelanggan.createdAt))
      .limit(PAGE_SIZE)
      .offset(offset),
    db.select({ count: count() }).from(pelanggan).where(whereClause),
  ]);

  const total = totalResult[0]?.count ?? 0;

  // Fetch filter options (unused in list view, used in create/edit forms)
  const [_allWilayah, _allKategori] = await Promise.all([
    db
      .select({ id: wilayah.id, nama: wilayah.nama, kode: wilayah.kode })
      .from(wilayah)
      .where(eq(wilayah.isActive, true))
      .orderBy(wilayah.nama),
    db
      .select({ id: kategori.id, nama: kategori.nama, kode: kategori.kode })
      .from(kategori)
      .where(eq(kategori.isActive, true))
      .orderBy(kategori.nama),
  ]);

  // Decrypt NIK for display (last 4 digits only)
  const pelangganWithNIK = pelangganResult.map((p) => ({
    ...p,
    nikLast4: p.nikEncrypted
      ? decryptNIK({
          ciphertext: p.nikEncrypted,
          iv: p.nikIv,
          authTag: p.nikAuthTag,
          keyVersion: p.nikKeyVersion,
        }).slice(-4)
      : '****',
  }));

  const statusOptions = [
    { value: '', label: 'Semua Status' },
    { value: 'AKTIF', label: 'Aktif' },
    { value: 'NONAKTIF', label: 'Nonaktif' },
    { value: 'MENUNGGU_VERIFIKASI', label: 'Menunggu Verifikasi' },
  ];

  const columns = [
    {
      key: 'nomorPelanggan',
      header: 'Nomor Pelanggan',
      render: (row: (typeof pelangganWithNIK)[0]) => (
        <span className="font-mono text-sm">{row.nomorPelanggan}</span>
      ),
    },
    {
      key: 'nama',
      header: 'Nama',
      render: (row: (typeof pelangganWithNIK)[0]) => (
        <div>
          <p className="font-medium">{row.nama}</p>
          <p className="text-xs text-muted-foreground">NIK: ****{row.nikLast4}</p>
        </div>
      ),
    },
    {
      key: 'wilayah',
      header: 'Wilayah',
      render: (row: (typeof pelangganWithNIK)[0]) => (
        <span className="text-sm">
          {row.wilayahNama} ({row.wilayahKode})
        </span>
      ),
    },
    {
      key: 'kategori',
      header: 'Kategori',
      render: (row: (typeof pelangganWithNIK)[0]) => row.kategoriNama,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: (typeof pelangganWithNIK)[0]) => (
        <StatusBadge status={row.status as PelangganStatus} />
      ),
    },
    {
      key: 'kontak',
      header: 'Kontak',
      render: (row: (typeof pelangganWithNIK)[0]) => (
        <div className="text-sm">
          {row.noTelp && <p>📞 {row.noTelp}</p>}
          {row.email && <p>✉️ {row.email}</p>}
        </div>
      ),
    },
    {
      key: 'tanggalDaftar',
      header: 'Tgl Daftar',
      render: (row: (typeof pelangganWithNIK)[0]) =>
        formatWIB(new Date(row.tanggalDaftar), 'dd MMM yyyy'),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (row: (typeof pelangganWithNIK)[0]) => (
        <div className="flex items-center gap-2">
          <Link
            href={`/pelanggan/${row.id}`}
            className="btn btn-sm btn-ghost hover:text-primary"
            title="Lihat detail"
          >
            <Eye className="size-4" />
          </Link>
          <Link
            href={`/pelanggan/${row.id}/edit`}
            className="btn btn-sm btn-ghost hover:text-primary"
            title="Edit"
          >
            <Edit className="size-4" />
          </Link>
          {row.status !== 'NONAKTIF' && (
            <button
              className="btn btn-sm btn-ghost hover:text-destructive"
              title="Nonaktifkan"
              onClick={() => confirmDeactivate(row.id, row.nomorPelanggan)}
            >
              <Shield className="size-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Manajemen Pelanggan</h1>
          <p className="text-muted-foreground">Kelola data pelanggan retribusi sampah</p>
        </div>
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <Link href="/pelanggan/tambah" className="btn btn-primary">
            <Plus className="mr-2 size-4" />
            Tambah Pelanggan
          </Link>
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
                value={search}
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
          <DataTable
            columns={columns}
            data={pelangganWithNIK}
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
                window.location.href = `/pelanggan?${params.toString()}`;
              },
            }}
            emptyMessage="Belum ada pelanggan"
          />
        </CardContent>
      </Card>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    aktif: 'bg-green-100 text-green-800',
    nonaktif: 'bg-red-100 text-red-800',
    menunggu_verifikasi: 'bg-yellow-100 text-yellow-800',
  };
  const labels: Record<string, string> = {
    aktif: 'Aktif',
    nonaktif: 'Nonaktif',
    menunggu_verifikasi: 'Menunggu Verifikasi',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[status] || colors.nonaktif}`}
    >
      {labels[status] || status}
    </span>
  );
}

function confirmDeactivate(id: string, nomor: string) {
  if (
    confirm(
      `Nonaktifkan pelanggan ${nomor}? Tagihan baru akan berhenti dibuat mulai periode berikutnya.`
    )
  ) {
    window.location.href = `/pelanggan/${id}/nonaktifkan`;
  }
}
