import { eq, ilike, or, desc, count, sql } from 'drizzle-orm';
import Link from 'next/link';
import { redirect } from 'next/navigation';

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
import { tunggakan, pelanggan, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { TunggakanStatus } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';
import { canAccessDashboard, isFieldOfficer } from '@/server/auth/page-access';

const PAGE_SIZE = 25;

export default async function TunggakanPage(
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
        ilike(tunggakan.nomorTunggakan, `%${search}%`),
        ilike(pelanggan.nama, `%${search}%`),
        ilike(pelanggan.nomorPelanggan, `%${search}%`)
      )
    );
  }
  if (status) {
    conditions.push(eq(tunggakan.status, status as TunggakanStatus));
  }
  if (isFieldOfficer(session.user)) {
    conditions.push(eq(tunggakan.ditagihOleh, session.user.id));
  }

  const whereClause =
    conditions.length > 0
      ? conditions.reduce((acc, c) => (acc ? sql`${acc} AND ${c}` : c))
      : undefined;

  const [tunggakanResult, totalResult] = await Promise.all([
    db
      .select({
        id: tunggakan.id,
        nomorTunggakan: tunggakan.nomorTunggakan,
        pelangganId: tunggakan.pelangganId,
        totalNominal: tunggakan.totalNominal,
        status: tunggakan.status,
        ditagihPada: tunggakan.ditagihPada,
        lunasPada: tunggakan.lunasPada,
        pelangganNama: pelanggan.nama,
        pelangganKode: pelanggan.nomorPelanggan,
        pelangganRt: pelanggan.rt,
        pelangganRw: pelanggan.rw,
        petugasNama: users.name,
      })
      .from(tunggakan)
      .leftJoin(pelanggan, eq(tunggakan.pelangganId, pelanggan.id))
      .leftJoin(users, eq(tunggakan.ditagihOleh, users.id))
      .where(whereClause)
      .orderBy(desc(tunggakan.createdAt))
      .limit(PAGE_SIZE)
      .offset(offset),
    db.select({ count: count() }).from(tunggakan).where(whereClause),
  ]);

  const statusOptions = [
    { value: '', label: 'Semua Status' },
    { value: TunggakanStatus.TERBUKA, label: 'Terbuka' },
    { value: TunggakanStatus.DALAM_PENAGIHAN, label: 'Dalam Penagihan' },
    { value: TunggakanStatus.LUNAS, label: 'Lunas' },
    { value: TunggakanStatus.DIBATALKAN, label: 'Dibatalkan' },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tunggakan</h1>
          <p className="text-muted-foreground">Kelola tunggakan pelanggan dan proses penagihan</p>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Daftar Tunggakan</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-col gap-4 sm:flex-row">
            <div className="flex-1">
              <Label htmlFor="search" className="sr-only">
                Cari
              </Label>
              <Input
                id="search"
                placeholder="Cari nomor tunggakan, nama, atau kode pelanggan..."
                value={search}
                name="search"
              />
            </div>
            <div className="w-56">
              <Select
                name="status"
                value={status}
                onValueChange={(v) => (window.location.href = `/tunggakan?status=${v}`)}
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
          </div>

          <DataTable
            columns={[
              {
                key: 'nomorTunggakan',
                header: 'Nomor Tunggakan',
                render: (row) => (
                  <Link
                    href={`/tunggakan/${row.id}`}
                    className="font-mono text-primary hover:underline"
                  >
                    {row.nomorTunggakan}
                  </Link>
                ),
              },
              {
                key: 'pelangganNama',
                header: 'Pelanggan',
                render: (row) => (
                  <div>
                    <p className="font-medium">{row.pelangganNama}</p>
                    <p className="text-sm text-muted-foreground">
                      {row.pelangganKode} • RT {row.pelangganRw}/{row.pelangganRt}
                    </p>
                  </div>
                ),
              },
              {
                key: 'totalNominal',
                header: 'Total Tunggakan',
                render: (row) => (
                  <div className="text-right font-mono text-red-600">
                    {formatRupiah(row.totalNominal)}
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
                    [TunggakanStatus.TERBUKA]: 'bg-red-100 text-red-800',
                    [TunggakanStatus.DALAM_PENAGIHAN]: 'bg-yellow-100 text-yellow-800',
                    [TunggakanStatus.LUNAS]: 'bg-green-100 text-green-800',
                    [TunggakanStatus.DIBATALKAN]: 'bg-gray-100 text-gray-800',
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
                key: 'ditagihPada',
                header: 'Ditagih Pada',
                render: (row) => (row.ditagihPada ? formatWIB(row.ditagihPada) : '-'),
              },
              {
                key: 'lunasPada',
                header: 'Lunas Pada',
                render: (row) => (row.lunasPada ? formatWIB(row.lunasPada) : '-'),
              },
            ]}
            data={tunggakanResult}
            keyExtractor={(row) => row.id}
            pagination={{
              page: currentPage,
              pageSize: PAGE_SIZE,
              total: totalResult[0]?.count ?? 0,
              onPageChange: (page) => {
                const params = new URLSearchParams({ page: page.toString() });
                if (search) params.set('search', search);
                if (status) params.set('status', status);
                window.location.href = `/tunggakan?${params.toString()}`;
              },
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
