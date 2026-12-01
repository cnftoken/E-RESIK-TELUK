import { eq, and, gte, lt, sql, count, desc } from 'drizzle-orm';
import { Users, CreditCard, TrendingUp, AlertTriangle } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { db } from '@/db';
import { pelanggan, tagihan, pembayaran, wilayah } from '@/db/schema';
import { formatRupiah } from '@/lib/rupiah';
import { nowWIB, getCurrentPeriod } from '@/lib/wib';

interface SummaryCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: string;
  href?: string;
}

function SummaryCard({ title, value, icon, trend, href }: SummaryCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className="text-muted-foreground">{icon}</div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {trend && <p className="mt-1 text-xs text-muted-foreground">{trend}</p>}
        {href && (
          <a href={href} className="mt-2 inline-block text-sm text-primary hover:underline">
            Lihat detail →
          </a>
        )}
      </CardContent>
    </Card>
  );
}

export default async function DashboardPage(
  _props: {},
  { searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }
) {
  const params = await searchParams;
  const currentPeriod = getCurrentPeriod();
  const selectedPeriode = typeof params.periode === 'string' ? params.periode : currentPeriod;
  const selectedWilayah = typeof params.wilayahId === 'string' ? params.wilayahId : undefined;

  const [year, month] = selectedPeriode.split('-').map(Number);

  const wilayahList = await db
    .select({ id: wilayah.id, nama: wilayah.nama, kode: wilayah.kode })
    .from(wilayah)
    .orderBy(wilayah.nama);

  const wilayahFilter = selectedWilayah ? eq(pelanggan.wilayahId, selectedWilayah) : undefined;
  const periodeFilter = eq(tagihan.periode, selectedPeriode);

  const todayStart = new Date(nowWIB().setHours(0, 0, 0, 0));
  const todayEnd = new Date(nowWIB().setHours(23, 59, 59, 999));

  // Fetch all stats in parallel
  const [
    activeCustomersResult,
    currentPeriodBillsResult,
    todayPaymentsResult,
    totalArrearsResult,
    revenueDataResult,
    recentActivityResult,
    topArrearsByWilayahResult,
  ] = await Promise.all([
    // Active customers count
    db
      .select({ count: count() })
      .from(pelanggan)
      .where(wilayahFilter ? and(eq(pelanggan.status, 'AKTIF'), wilayahFilter) : eq(pelanggan.status, 'AKTIF')),

    // Current period bills
    db
      .select({
        total: sql<number>`coalesce(sum(${tagihan.nominal}), 0)`,
        paid: sql<number>`coalesce(sum(${tagihan.dibayar}), 0)`,
        count: count(),
      })
      .from(tagihan)
      .innerJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
      .where(
        wilayahFilter
          ? and(periodeFilter, wilayahFilter)
          : and(periodeFilter)
      ),

    // Today's payments
    db
      .select({
        total: sql<number>`coalesce(sum(${pembayaran.nominal}), 0)`,
        count: count(),
      })
      .from(pembayaran)
      .innerJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
      .where(
        wilayahFilter
          ? and(
              gte(pembayaran.dicatatPada, todayStart),
              lt(pembayaran.dicatatPada, todayEnd),
              wilayahFilter
            )
          : and(
              gte(pembayaran.dicatatPada, todayStart),
              lt(pembayaran.dicatatPada, todayEnd)
            )
      ),

    // Total arrears (unpaid bills)
    db
      .select({
        total: sql<number>`coalesce(sum(${tagihan.nominal} - ${tagihan.dibayar}), 0)`,
        count: count(),
      })
      .from(tagihan)
      .innerJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
      .where(
        wilayahFilter
          ? and(eq(tagihan.status, 'terbit'), lt(tagihan.jatuhTempo, new Date()), wilayahFilter)
          : and(eq(tagihan.status, 'terbit'), lt(tagihan.jatuhTempo, new Date()))
      ),

    // Revenue for last 12 months
    db
      .select({
        periode: tagihan.periode,
        total: sql<number>`coalesce(sum(${tagihan.dibayar}), 0)`,
      })
      .from(tagihan)
      .innerJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
      .where(
        wilayahFilter
          ? and(gte(tagihan.periode, `${year - 1}-${String(month).padStart(2, '0')}`), wilayahFilter)
          : gte(tagihan.periode, `${year - 1}-${String(month).padStart(2, '0')}`)
      )
      .groupBy(tagihan.periode)
      .orderBy(tagihan.periode),

    // Recent activity (last 20)
    db
      .select({
        id: pembayaran.id,
        nominal: pembayaran.nominal,
        metode: pembayaran.metode,
        dicatatPada: pembayaran.dicatatPada,
        pelangganNama: pelanggan.nama,
        pelangganNomor: pelanggan.nomorPelanggan,
      })
      .from(pembayaran)
      .innerJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
      .where(wilayahFilter ? wilayahFilter : undefined)
      .orderBy(desc(pembayaran.dicatatPada))
      .limit(20),

    // Top arrears by wilayah
    db
      .select({
        wilayahNama: wilayah.nama,
        wilayahKode: wilayah.kode,
        totalArrears: sql<number>`coalesce(sum(${tagihan.nominal} - ${tagihan.dibayar}), 0)`,
        count: count(),
      })
      .from(tagihan)
      .innerJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
      .innerJoin(wilayah, eq(pelanggan.wilayahId, wilayah.id))
      .where(
        wilayahFilter
          ? and(eq(tagihan.status, 'terbit'), lt(tagihan.jatuhTempo, new Date()), wilayahFilter)
          : and(eq(tagihan.status, 'terbit'), lt(tagihan.jatuhTempo, new Date()))
      )
      .groupBy(wilayah.id, wilayah.nama, wilayah.kode)
      .orderBy(sql`total_arrears DESC`)
      .limit(10),
  ]);

  const activeCustomers = activeCustomersResult[0]?.count ?? 0;
  const currentBills = currentPeriodBillsResult[0] ?? { total: 0, paid: 0, count: 0 };
  const todayPayments = todayPaymentsResult[0] ?? { total: 0, count: 0 };
  const totalArrears = totalArrearsResult[0] ?? { total: 0, count: 0 };
  const realizationPct =
    currentBills.total > 0 ? ((currentBills.paid / currentBills.total) * 100).toFixed(1) : '0.0';

  return (
    <div className="space-y-6">
      {/* Page header with filters */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">
            Ringkasan performa retribusi sampah periode {selectedPeriode}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 items-end sm:items-center">
          <div className="flex items-center gap-2">
            <label className="text-sm text-muted-foreground">Wilayah:</label>
            <select
              className="border border-input bg-background rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              onChange={(e) => {
                const target = e.target as HTMLSelectElement;
                const url = new URL(window.location.href);
                if (target.value) url.searchParams.set('wilayahId', target.value);
                else url.searchParams.delete('wilayahId');
                window.location.href = url.toString();
              }}
              defaultValue={selectedWilayah ?? ''}
            >
              <option value="">Semua Wilayah</option>
              {wilayahList.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.kode} - {w.nama}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm text-muted-foreground">Periode:</label>
            <select
              className="border border-input bg-background rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              onChange={(e) => {
                const target = e.target as HTMLSelectElement;
                const url = new URL(window.location.href);
                url.searchParams.set('periode', target.value);
                url.searchParams.delete('wilayahId');
                window.location.href = url.toString();
              }}
              defaultValue={selectedPeriode}
            >
              <option value={currentPeriod}>{currentPeriod} (saat ini)</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Periode:</span>
            <span className="text-sm font-medium">{selectedPeriode}</span>
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <SummaryCard
          title="Pelanggan Aktif"
          value={activeCustomers.toLocaleString('id-ID')}
          icon={<Users className="size-6 text-blue-500" />}
          href="/pelanggan"
        />
        <SummaryCard
          title="Tagihan Periode Ini"
          value={formatRupiah(BigInt(currentBills.total))}
          icon={<CreditCard className="size-6 text-green-500" />}
          trend={`${currentBills.count} tagihan • ${realizationPct}% terbayar`}
          href="/tagihan"
        />
        <SummaryCard
          title="Realisasi"
          value={`${realizationPct}%`}
          icon={<TrendingUp className="size-6 text-emerald-500" />}
          trend={
            currentBills.total > 0
              ? `Rp ${formatRupiah(BigInt(currentBills.paid))} dari Rp ${formatRupiah(BigInt(currentBills.total))}`
              : 'Belum ada tagihan'
          }
          href="/tagihan"
        />
        <SummaryCard
          title="Pembayaran Hari Ini"
          value={formatRupiah(BigInt(todayPayments.total))}
          icon={<CreditCard className="size-6 text-purple-500" />}
          trend={`${todayPayments.count} transaksi`}
          href="/pembayaran"
        />
        <SummaryCard
          title="Total Tunggakan"
          value={formatRupiah(BigInt(totalArrears.total))}
          icon={<AlertTriangle className="size-6 text-red-500" />}
          trend={`${totalArrears.count} tagihan tertunggak`}
          href="/tunggakan"
        />
      </div>

      {/* Charts and tables */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        {/* Revenue chart - spans 4 columns */}
        <Card className="md:col-span-4 lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-lg">Pendapatan 12 Bulan Terakhir</CardTitle>
          </CardHeader>
          <CardContent>
            <RevenueChart data={revenueDataResult} />
          </CardContent>
        </Card>

        {/* Top arrears by wilayah - spans 3 columns */}
        <Card className="md:col-span-2 lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-lg">Tunggakan Terbanyak per Wilayah</CardTitle>
          </CardHeader>
          <CardContent>
            <TopArrearsTable data={topArrearsByWilayahResult} />
          </CardContent>
        </Card>

        {/* Recent activity - spans 4 columns */}
        <Card className="md:col-span-4 lg:col-span-4">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Aktivitas Terbaru</CardTitle>
            <a href="/pembayaran" className="text-sm text-primary hover:underline">
              Lihat semua
            </a>
          </CardHeader>
          <CardContent>
            <RecentActivityTable data={recentActivityResult} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function RevenueChart({ data }: { data: Array<{ periode: string; total: number }> }) {
  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        Belum ada data pendapatan
      </div>
    );
  }

  const maxTotal = Math.max(...data.map((d) => d.total));
  const barHeight = 40;

  return (
    <div className="flex h-64 items-end justify-between gap-2 p-2">
      {data.map((item) => (
        <div key={item.periode} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <div
            className="w-full rounded-t bg-primary/10 transition-all hover:bg-primary/20"
            style={{
              height: maxTotal > 0 ? `${(item.total / maxTotal) * (barHeight * 10)}%` : '0%',
              minHeight: item.total > 0 ? '8px' : '0',
            }}
            title={`${item.periode}: ${formatRupiah(BigInt(item.total))}`}
          />
          <span className="rotate-0 text-xs whitespace-nowrap text-muted-foreground">
            {item.periode.slice(5)}
          </span>
        </div>
      ))}
    </div>
  );
}

function TopArrearsTable({
  data,
}: {
  data: Array<{ wilayahNama: string; wilayahKode: string; totalArrears: number; count: number }>;
}) {
  if (data.length === 0) {
    return <div className="py-8 text-center text-muted-foreground">Tidak ada tunggakan</div>;
  }

  return (
    <div className="max-h-64 space-y-3 overflow-y-auto">
      {data.map((item, index) => (
        <div
          key={item.wilayahKode}
          className="flex items-center justify-between rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted"
        >
          <div className="flex items-center gap-3">
            <span className="w-8 text-center text-sm font-medium text-muted-foreground">
              {index + 1}
            </span>
            <div>
              <p className="font-medium">{item.wilayahNama}</p>
              <p className="text-xs text-muted-foreground">{item.count} tagihan</p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-semibold text-red-600">{formatRupiah(BigInt(item.totalArrears))}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function RecentActivityTable({
  data,
}: {
  data: Array<{
    id: string;
    nominal: bigint;
    metode: string;
    dicatatPada: Date;
    pelangganNama: string;
    pelangganNomor: string;
  }>;
}) {
  if (data.length === 0) {
    return (
      <div className="py-8 text-center text-muted-foreground">Belum ada aktivitas pembayaran</div>
    );
  }

  return (
    <div className="max-h-64 space-y-3 overflow-y-auto">
      {data.map((item) => (
        <div
          key={item.id}
          className="flex items-center justify-between rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted"
        >
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CreditCard className="size-5" />
            </div>
            <div>
              <p className="font-medium">{item.pelangganNama}</p>
              <p className="text-xs text-muted-foreground">
                {item.pelangganNomor} • {item.metode}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-semibold">{formatRupiah(BigInt(item.nominal))}</p>
            <p className="text-xs text-muted-foreground">
              {new Date(item.dicatatPada).toLocaleString('id-ID', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
