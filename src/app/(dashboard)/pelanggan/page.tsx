import { eq, ilike, or, desc, count, sql, and } from 'drizzle-orm';
import { Users, Plus, Search, Download, Upload } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { db } from '@/db';
import { pelanggan, wilayah, kategori, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { decryptNIK } from '@/lib/crypto';
import { PelangganStatus } from '@/lib/domain';
import { canAccessDashboard } from '@/server/auth/page-access';

import { PelangganTable, type PelangganRow } from './PelangganTable';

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
        sql`${pelanggan.nikEncrypted} LIKE %${search.slice(-4)}%`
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
        status: pelanggan.status,
        noTelp: pelanggan.noTelp,
        email: pelanggan.email,
        tanggalDaftar: pelanggan.tanggalDaftar,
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

  const rows: PelangganRow[] = pelangganResult.map((p) => ({
    id: p.id,
    nomorPelanggan: p.nomorPelanggan,
    nama: p.nama,
    nikLast4: p.nikEncrypted
      ? decryptNIK({
          ciphertext: p.nikEncrypted,
          iv: p.nikIv,
          authTag: p.nikAuthTag,
          keyVersion: p.nikKeyVersion,
        }).slice(-4)
      : '****',
    wilayahNama: p.wilayahNama,
    wilayahKode: p.wilayahKode,
    kategoriNama: p.kategoriNama,
    status: p.status,
    noTelp: p.noTelp,
    email: p.email,
    tanggalDaftar: p.tanggalDaftar.toISOString(),
  }));

  const statusOptions = [
    { value: '', label: 'Semua Status' },
    { value: 'AKTIF', label: 'Aktif' },
    { value: 'NONAKTIF', label: 'Nonaktif' },
    { value: 'MENUNGGU_VERIFIKASI', label: 'Menunggu Verifikasi' },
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
            rows={rows}
            total={total}
            currentPage={currentPage}
            pageSize={PAGE_SIZE}
            search={search}
            status={status}
          />
        </CardContent>
      </Card>
    </div>
  );
}
