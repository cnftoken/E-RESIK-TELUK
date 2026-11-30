import { eq, ilike, or, desc, count, sql } from 'drizzle-orm';
import { FileText, Plus, Search, Eye, Download, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { db } from '@/db';
import { pembayaran, pelanggan, tagihan, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { PembayaranMetode } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';

const PAGE_SIZE = 25;

export default async function PembayaranPage(
  searchParams: Promise<{ page?: string; search?: string; metode?: string }>
) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN', 'PETUGAS'].includes(session.user.role)) {
    redirect('/dashboard');
  }

  const { page = '1', search = '', metode = '' } = await searchParams;
  const currentPage = parseInt(page, 10);
  const offset = (currentPage - 1) * PAGE_SIZE;

  const conditions = [];
  if (search) {
    conditions.push(
      or(
        ilike(pembayaran.nomorPembayaran, `%${search}%`),
        ilike(pelanggan.nama, `%${search}%`),
        ilike(pelanggan.nomorPelanggan, `%${search}%`)
      )
    );
  }
  if (metode) {
    conditions.push(eq(pembayaran.metode, metode as PembayaranMetode));
  }

  if (session.user.role === 'PETUGAS') {
    conditions.push(eq(pembayaran.dicatatOleh, session.user.id));
  }

  const whereClause =
    conditions.length > 0
      ? conditions.reduce((acc, c) => (acc ? sql`${acc} AND ${c}` : c))
      : undefined;

  const [pembayaranResult, totalResult] = await Promise.all([
    db
      .select({
        id: pembayaran.id,
        nomorPembayaran: pembayaran.nomorPembayaran,
        tagihanId: pembayaran.tagihanId,
        pelangganId: pembayaran.pelangganId,
        nominal: pembayaran.nominal,
        metode: pembayaran.metode,
        referensi: pembayaran.referensi,
        idempotencyKey: pembayaran.idempotencyKey,
        dicatatPada: pembayaran.dicatatPada,
        dibatalkanPada: pembayaran.dibatalkanPada,
        pelangganNama: pelanggan.nama,
        pelangganKode: pelanggan.nomorPelanggan,
        tagihanNomor: tagihan.nomorTagihan,
        dicatatOlehNama: users.name,
      })
      .from(pembayaran)
      .leftJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
      .leftJoin(tagihan, eq(pembayaran.tagihanId, tagihan.id))
      .leftJoin(users, eq(pembayaran.dicatatOleh, users.id))
      .where(whereClause)
      .orderBy(desc(pembayaran.dicatatPada))
      .limit(PAGE_SIZE)
      .offset(offset),
    db.select({ count: count() }).from(pembayaran).where(whereClause),
  ]);

  const total = totalResult[0]?.count ?? 0;

  const metodeOptions = [
    { value: '', label: 'Semua Metode' },
    { value: 'TUNAI', label: 'Tunai' },
    { value: 'TRANSFER', label: 'Transfer' },
    { value: 'QRIS', label: 'QRIS' },
  ];

  const columns = [
    {
      key: 'nomorPembayaran',
      header: 'Nomor Pembayaran',
      render: (row: (typeof pembayaranResult)[0]) => (
        <span className="font-mono text-sm">{row.nomorPembayaran}</span>
      ),
    },
    {
      key: 'pelanggan',
      header: 'Pelanggan',
      render: (row: (typeof pembayaranResult)[0]) => (
        <div>
          <p className="font-medium">{row.pelangganNama}</p>
          <p className="text-xs text-muted-foreground">{row.pelangganKode}</p>
        </div>
      ),
    },
    {
      key: 'tagihan',
      header: 'Tagihan',
      render: (row: (typeof pembayaranResult)[0]) => (
        <span className="font-mono text-sm">{row.tagihanNomor || '-'}</span>
      ),
    },
    {
      key: 'nominal',
      header: 'Nominal',
      render: (row: (typeof pembayaranResult)[0]) => (
        <span className="text-right font-mono">{formatRupiah(row.nominal)}</span>
      ),
      className: 'text-right',
    },
    {
      key: 'metode',
      header: 'Metode',
      render: (row: (typeof pembayaranResult)[0]) => (
        <span className="capitalize">{row.metode.toLowerCase()}</span>
      ),
    },
    {
      key: 'referensi',
      header: 'Referensi',
      render: (row: (typeof pembayaranResult)[0]) => (
        <span className="text-sm">{row.referensi || '-'}</span>
      ),
    },
    {
      key: 'dicatatPada',
      header: 'Tanggal',
      render: (row: (typeof pembayaranResult)[0]) =>
        formatWIB(new Date(row.dicatatPada), 'dd MMM yyyy HH:mm'),
    },
    {
      key: 'dicatatOleh',
      header: 'Petugas',
      render: (row: (typeof pembayaranResult)[0]) => (
        <span className="text-sm">{row.dicatatOlehNama || '-'}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: (typeof pembayaranResult)[0]) =>
        row.dibatalkanPada ? (
          <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800">
            Dibatalkan
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800">
            Valid
          </span>
        ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (row: (typeof pembayaranResult)[0]) => (
        <div className="flex items-center gap-2">
          <Link
            href={`/pembayaran/${row.id}`}
            className="btn btn-sm btn-ghost hover:text-primary"
            title="Lihat detail"
          >
            <Eye className="size-4" />
          </Link>
          <Link
            href={`/pembayaran/${row.id}/kuitansi`}
            className="btn btn-sm btn-ghost hover:text-primary"
            title="Kuitansi"
          >
            <Download className="size-4" />
          </Link>
          {!row.dibatalkanPada && (
            <form
              action={`/api/pembayaran/${row.id}/batalkan`}
              method="POST"
              onSubmit={(e) => {
                e.preventDefault();
                const alasan = prompt('Alasan pembatalan (wajib):');
                if (!alasan) return;
                const input = document.createElement('input');
                input.type = 'hidden';
                input.name = 'alasan';
                input.value = alasan;
                e.currentTarget.appendChild(input);
                e.currentTarget.submit();
              }}
            >
              <button
                type="submit"
                className="btn btn-sm btn-ghost hover:text-red-600"
                title="Batalkan (reversal)"
              >
                <RotateCcw className="size-4 text-red-600" />
              </button>
            </form>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Manajemen Pembayaran</h1>
          <p className="text-muted-foreground">
            Kelola pencatatan pembayaran retribusi dengan alokasi FIFO
          </p>
        </div>
        <Link href="/pembayaran/tambah" className="btn btn-primary">
          <Plus className="mr-2 size-4" />
          Catat Pembayaran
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
                placeholder="Cari nomor pembayaran, nama, atau kode pelanggan..."
                value={search}
                className="max-w-xs"
              />
            </div>
            <div className="w-full md:w-48">
              <Label htmlFor="metode" className="sr-only">
                Filter Metode
              </Label>
              <Select name="metode" value={metode}>
                <SelectTrigger>
                  <SelectValue placeholder="Semua Metode" />
                </SelectTrigger>
                <SelectContent>
                  {metodeOptions.map((opt) => (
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
            {(search || metode) && (
              <a href="/pembayaran" className="btn btn-outline w-full md:w-auto">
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
            Daftar Pembayaran ({total})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={pembayaranResult}
            keyExtractor={(row) => row.id}
            pagination={{
              page: currentPage,
              pageSize: PAGE_SIZE,
              total,
              onPageChange: (newPage) => {
                const params = new URLSearchParams();
                params.set('page', newPage.toString());
                if (search) params.set('search', search);
                if (metode) params.set('metode', metode);
                window.location.href = `/pembayaran?${params.toString()}`;
              },
            }}
            emptyMessage="Belum ada pembayaran"
          />
        </CardContent>
      </Card>
    </div>
  );
}
