import { Users, CreditCard, TrendingUp, AlertTriangle } from 'lucide-react';
import { redirect } from 'next/navigation';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { getCurrentPeriod } from '@/lib/wib';
import { getDashboardAction } from '@/server/actions/dashboard';
import { canAccessDashboard } from '@/server/auth/page-access';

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
  _props: object,
  { searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }
) {
  const session = await getServerSession();
  if (!session?.user) {
    redirect('/login');
  }
  if (session.user.role === UserRole.WARGA) {
    redirect('/portal');
  }
  if (!canAccessDashboard(session.user)) {
    return null;
  }

  const params = await searchParams;
  const currentPeriod = getCurrentPeriod();
  const selectedPeriode = typeof params.periode === 'string' ? params.periode : currentPeriod;
  const selectedWilayah = typeof params.wilayahId === 'string' ? params.wilayahId : undefined;

  const result = await getDashboardAction({
    periode: selectedPeriode,
    wilayahId: selectedWilayah,
  });

  if ('error' in result) {
    return null;
  }

  const { wilayahList, stats } = result;
  const {
    activeCustomers,
    currentBills,
    todayPayments,
    totalArrears,
    revenueByPeriode,
    recentActivity,
    topArrearsByWilayah,
  } = stats;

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
        <div className="flex flex-col items-end gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <label className="text-sm text-muted-foreground">Wilayah:</label>
            <select
              className="rounded-md border border-input bg-background px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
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
              className="rounded-md border border-input bg-background px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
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
        <Card className="md:col-span-4 lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-lg">Pendapatan 12 Bulan Terakhir</CardTitle>
          </CardHeader>
          <CardContent>
            <RevenueChart data={revenueByPeriode} />
          </CardContent>
        </Card>

        <Card className="md:col-span-2 lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-lg">Tunggakan Terbanyak per Wilayah</CardTitle>
          </CardHeader>
          <CardContent>
            <TopArrearsTable data={topArrearsByWilayah} />
          </CardContent>
        </Card>

        <Card className="md:col-span-4 lg:col-span-4">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Aktivitas Terbaru</CardTitle>
            <a href="/pembayaran" className="text-sm text-primary hover:underline">
              Lihat semua
            </a>
          </CardHeader>
          <CardContent>
            <RecentActivityTable data={recentActivity} />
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
            <p className="font-semibold">{formatRupiah(item.nominal)}</p>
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
