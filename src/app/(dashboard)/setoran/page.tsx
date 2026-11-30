import { eq, ilike, or, desc, count, sql } from 'drizzle-orm';
import { Plus, Download } from 'lucide-react';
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
import { setoran, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { SetoranStatus } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';

const PAGE_SIZE = 25;

export default async function SetoranPage(
  searchParams: Promise<{ page?: string; search?: string; status?: string; periode?: string }>
) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN', 'PETUGAS'].includes(session.user.role)) {
    redirect('/dashboard');
  }

  const { page = '1', search = '', status = '', periode = '' } = await searchParams;
  const currentPage = parseInt(page, 10);
  const offset = (currentPage - 1) * PAGE_SIZE;

  const conditions = [];
  if (search) {
    conditions.push(
      or(ilike(setoran.nomorSetoran, `%${search}%`), ilike(users.name, `%${search}%`))
    );
  }
  if (status) {
    conditions.push(eq(setoran.status, status as SetoranStatus));
  }
  if (periode) {
    conditions.push(eq(setoran.periode, periode));
  }
  if (session.user.role === 'PETUGAS') {
    conditions.push(eq(setoran.petugasId, session.user.id));
  }

  const whereClause =
    conditions.length > 0
      ? conditions.reduce((acc, c) => (acc ? sql`${acc} AND ${c}` : c))
      : undefined;

  const [setoranResult, totalResult] = await Promise.all([
    db
      .select({
        id: setoran.id,
        nomorSetoran: setoran.nomorSetoran,
        periode: setoran.periode,
        totalNominal: setoran.totalNominal,
        status: setoran.status,
        dicatatPada: setoran.dicatatPada,
        diverifikasiPada: setoran.diverifikasiPada,
        petugasNama: users.name,
      })
      .from(setoran)
      .leftJoin(users, eq(setoran.petugasId, users.id))
      .where(whereClause)
      .orderBy(desc(setoran.dicatatPada))
      .limit(PAGE_SIZE)
      .offset(offset),
    db.select({ count: count() }).from(setoran).where(whereClause),
  ]);

  const totalPages = Math.ceil((totalResult[0]?.count ?? 0) / PAGE_SIZE);

  const statusOptions = [
    { value: '', label: 'Semua Status' },
    { value: SetoranStatus.MENUNGGU, label: 'Menunggu' },
    { value: SetoranStatus.DITERIMA, label: 'Diterima' },
    { value: SetoranStatus.DITOLAK, label: 'Ditolak' },
  ];

  const periodeOptions = await db
    .selectDistinct({ periode: setoran.periode })
    .from(setoran)
    .orderBy(desc(setoran.periode));

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Setoran</h1>
          <p className="text-muted-foreground">
            Kelola setoran pembayaran petugas ke kas kelurahan
          </p>
        </div>
        <Link href="/setoran/tambah" className="btn btn-primary">
          <Plus className="mr-2 size-4" />
          Tambah Setoran
        </Link>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Daftar Setoran</CardTitle>
          <div className="flex items-center gap-2">
            <form action="/setoran/export" method="GET" className="flex items-center gap-2">
              <Input type="hidden" name="search" value={search} />
              <Input type="hidden" name="status" value={status} />
              <Input type="hidden" name="periode" value={periode} />
              <Button type="submit" variant="outline" size="sm">
                <Download className="mr-2 size-4" />
                Ekspor CSV
              </Button>
            </form>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-col gap-4 sm:flex-row">
            <div className="flex-1">
              <Label htmlFor="search" className="sr-only">
                Cari
              </Label>
              <Input
                id="search"
                placeholder="Cari nomor setoran, nama petugas..."
                value={search}
                name="search"
              />
            </div>
            <div className="w-48">
              <Select
                name="status"
                value={status}
                onValueChange={(v) =>
                  (window.location.href = `/setoran?status=${v}&periode=${periode}`)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Status" />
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
            <div className="w-48">
              <Select
                name="periode"
                value={periode}
                onValueChange={(v) =>
                  (window.location.href = `/setoran?status=${status}&periode=${v}`)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Periode" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Semua Periode</SelectItem>
                  {periodeOptions.map((p) => (
                    <SelectItem key={p.periode} value={p.periode}>
                      {p.periode}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DataTable
            columns={[
              {
                accessorKey: 'nomorSetoran',
                header: 'Nomor Setoran',
                cell: ({ row }) => (
                  <Link
                    href={`/setoran/${row.original.id}`}
                    className="font-mono text-primary hover:underline"
                  >
                    {row.getValue('nomorSetoran')}
                  </Link>
                ),
              },
              {
                accessorKey: 'periode',
                header: 'Periode',
              },
              {
                accessorKey: 'petugasNama',
                header: 'Petugas',
              },
              {
                accessorKey: 'totalNominal',
                header: 'Total Nominal',
                cell: ({ getValue }) => (
                  <div className="text-right font-mono">{formatRupiah(getValue() as bigint)}</div>
                ),
              },
              {
                accessorKey: 'status',
                header: 'Status',
                cell: ({ getValue }) => {
                  const status = getValue() as string;
                  const colors: Record<string, string> = {
                    [SetoranStatus.MENUNGGU]: 'bg-yellow-100 text-yellow-800',
                    [SetoranStatus.DITERIMA]: 'bg-green-100 text-green-800',
                    [SetoranStatus.DITOLAK]: 'bg-red-100 text-red-800',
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
                accessorKey: 'dicatatPada',
                header: 'Dicatat Pada',
                cell: ({ getValue }) => formatWIB(getValue() as Date),
              },
              {
                accessorKey: 'diverifikasiPada',
                header: 'Diverifikasi Pada',
                cell: ({ getValue }) => (getValue() ? formatWIB(getValue() as Date) : '-'),
              },
            ]}
            data={setoranResult}
            pageCount={totalPages}
            currentPage={currentPage}
            searchParams={{ search, status, periode }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
