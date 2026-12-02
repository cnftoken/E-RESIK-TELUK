import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Truck,
  Users,
  TrendingUp,
} from 'lucide-react';
import { redirect } from 'next/navigation';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import { getRoleLabel, getStatusLabel } from '@/lib/domain/labels';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB, getCurrentPeriod } from '@/lib/wib';
import { getDashboardAction } from '@/server/actions/dashboard';
import { canAccessDashboard } from '@/server/auth/page-access';
import {
  getDashboardPeriodOptions,
  type DashboardActivity,
  type EducationDashboardStats,
  type OperationalDashboardStats,
} from '@/server/services/dashboard';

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

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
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
  const periodOptions = getDashboardPeriodOptions(currentPeriod);
  const requestedPeriode = typeof params.periode === 'string' ? params.periode : currentPeriod;
  const selectedPeriode = periodOptions.includes(requestedPeriode)
    ? requestedPeriode
    : currentPeriod;
  const selectedWilayah = typeof params.wilayahId === 'string' ? params.wilayahId : undefined;

  const result = await getDashboardAction({
    periode: selectedPeriode,
    wilayahId: selectedWilayah,
  });

  if ('error' in result) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Dashboard belum tersedia</CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground">{result.error}</CardContent>
      </Card>
    );
  }

  const { wilayahList, stats, operationalStats, educationStats } = result;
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
  const isFieldOfficer =
    session.user.role === UserRole.SEKSI_IURAN || session.user.role === UserRole.SEKSI_OPERASIONAL;

  return (
    <div className="space-y-6">
      {/* Page header with filters */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">
            {getRoleLabel(session.user.role)} · ringkasan operasional periode {selectedPeriode}
          </p>
        </div>
        <div className="flex flex-col items-end gap-3 sm:flex-row sm:items-center">
          {isFieldOfficer ? (
            <div className="text-sm text-muted-foreground">
              Wilayah:{' '}
              <span className="font-medium text-foreground">
                {wilayahList[0]?.nama ?? 'Belum ditetapkan'}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <label className="text-sm text-muted-foreground" htmlFor="wilayah-filter">
                Wilayah:
              </label>
              <select
                id="wilayah-filter"
                className="rounded-md border border-input bg-background px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
                onChange={(e) => {
                  const url = new URL(window.location.href);
                  if (e.target.value) url.searchParams.set('wilayahId', e.target.value);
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
          )}
          <div className="flex items-center gap-2">
            <label className="text-sm text-muted-foreground" htmlFor="periode-filter">
              Periode:
            </label>
            <select
              id="periode-filter"
              className="rounded-md border border-input bg-background px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
              onChange={(e) => {
                const url = new URL(window.location.href);
                url.searchParams.set('periode', e.target.value);
                window.location.href = url.toString();
              }}
              defaultValue={selectedPeriode}
            >
              {periodOptions.map((period) => (
                <option key={period} value={period}>
                  {period}
                  {period === currentPeriod ? ' (saat ini)' : ''}
                </option>
              ))}
            </select>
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
          title="Tagihan Periode Terpilih"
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
            <CardTitle className="text-lg">Pendapatan 12 Bulan hingga {selectedPeriode}</CardTitle>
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
          </CardHeader>
          <CardContent>
            <RecentActivityTable data={recentActivity} />
          </CardContent>
        </Card>
      </div>

      {operationalStats && <OperationalDashboard stats={operationalStats} />}
      {educationStats && <EducationDashboard stats={educationStats} />}
    </div>
  );
}

function OperationalDashboard({ stats }: { stats: OperationalDashboardStats }) {
  return (
    <section className="space-y-4" aria-labelledby="operasional-title">
      <h2 id="operasional-title" className="text-xl font-semibold">
        Ringkasan Operasional
      </h2>
      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard
          title="Jadwal Hari Ini"
          value={stats.todayScheduleCount}
          icon={<CalendarDays className="size-6 text-blue-500" />}
          href="/pengangkutan"
        />
        <SummaryCard
          title="Terlaksana"
          value={stats.todayRealizedCount}
          icon={<CheckCircle2 className="size-6 text-green-500" />}
          trend="Jadwal dengan realisasi selesai atau sebagian"
          href="/pengangkutan"
        />
        <SummaryCard
          title="Kendala Aktif"
          value={stats.openIssueCount}
          icon={<AlertTriangle className="size-6 text-amber-500" />}
          href="#kendala-operasional"
        />
      </div>
      <Card id="kendala-operasional">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Kendala Operasional Terbuka</CardTitle>
          <a href="/pengangkutan" className="text-sm text-primary hover:underline">
            Pengangkutan
          </a>
        </CardHeader>
        <CardContent>
          {stats.openIssues.length === 0 ? (
            <p className="py-4 text-center text-muted-foreground">Tidak ada kendala terbuka</p>
          ) : (
            <ul className="space-y-3">
              {stats.openIssues.map((issue) => (
                <li
                  key={issue.id}
                  className="flex items-start justify-between gap-4 rounded-lg bg-muted/50 p-3"
                >
                  <div>
                    <p className="font-medium">{issue.judul}</p>
                    <p className="text-sm text-muted-foreground">
                      {issue.wilayahNama} · {formatWIB(issue.createdAt)}
                    </p>
                  </div>
                  <span className="text-sm text-amber-700">{getStatusLabel(issue.status)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Jadwal Pengangkutan Mendatang</CardTitle>
        </CardHeader>
        <CardContent>
          {stats.upcomingSchedules.length === 0 ? (
            <p className="py-4 text-center text-muted-foreground">Belum ada jadwal mendatang</p>
          ) : (
            <ul className="space-y-3">
              {stats.upcomingSchedules.map((schedule) => (
                <li
                  key={schedule.id}
                  className="flex items-center justify-between gap-4 rounded-lg bg-muted/50 p-3"
                >
                  <div className="flex items-center gap-3">
                    <Truck className="size-5 text-primary" />
                    <div>
                      <p className="font-medium">
                        {schedule.nomorJadwal} · {schedule.rute}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {formatWIB(schedule.tanggal, 'dd MMM yyyy, HH:mm')}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {schedule.realisasiStatus
                      ? getStatusLabel(schedule.realisasiStatus)
                      : 'Menunggu'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

function EducationDashboard({ stats }: { stats: EducationDashboardStats }) {
  return (
    <section className="space-y-4" aria-labelledby="penyuluhan-title">
      <h2 id="penyuluhan-title" className="text-xl font-semibold">
        Ringkasan Penyuluhan
      </h2>
      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard
          title="Draf"
          value={stats.draftCount}
          icon={<CalendarDays className="size-6 text-muted-foreground" />}
          href="/penyuluhan"
        />
        <SummaryCard
          title="Terjadwal"
          value={stats.scheduledCount}
          icon={<CalendarDays className="size-6 text-blue-500" />}
          href="/penyuluhan"
        />
        <SummaryCard
          title="Berlangsung"
          value={stats.ongoingCount}
          icon={<CheckCircle2 className="size-6 text-green-500" />}
          href="/penyuluhan"
        />
      </div>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Kegiatan Mendatang</CardTitle>
          <a href="/penyuluhan" className="text-sm text-primary hover:underline">
            Lihat kegiatan
          </a>
        </CardHeader>
        <CardContent>
          {stats.upcomingActivities.length === 0 ? (
            <p className="py-4 text-center text-muted-foreground">Belum ada kegiatan terjadwal</p>
          ) : (
            <ul className="space-y-3">
              {stats.upcomingActivities.map((activity) => (
                <li
                  key={activity.id}
                  className="flex items-center justify-between gap-4 rounded-lg bg-muted/50 p-3"
                >
                  <div>
                    <p className="font-medium">{activity.judul}</p>
                    <p className="text-sm text-muted-foreground">
                      {getStatusLabel(activity.jenis)} ·{' '}
                      {formatWIB(activity.tanggal, 'dd MMM yyyy, HH:mm')}
                      {activity.lokasi ? ` · ${activity.lokasi}` : ''}
                    </p>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {activity.pesertaCount} peserta
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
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

function RecentActivityTable({ data }: { data: DashboardActivity[] }) {
  if (data.length === 0) {
    return (
      <div className="py-8 text-center text-muted-foreground">Belum ada aktivitas terbaru</div>
    );
  }

  const icons = {
    pembayaran: CreditCard,
    tagihan: CalendarDays,
    keluhan: AlertTriangle,
    setoran: CheckCircle2,
  };

  return (
    <div className="max-h-64 space-y-3 overflow-y-auto">
      {data.map((item) => {
        const Icon = icons[item.kind];

        return (
          <a
            key={`${item.kind}-${item.id}`}
            href={item.href}
            className="flex items-center justify-between rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted"
          >
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-5" />
              </div>
              <div>
                <p className="font-medium">{item.title}</p>
                <p className="text-xs text-muted-foreground">{item.detail}</p>
              </div>
            </div>
            <div className="text-right">
              {item.amount !== undefined && (
                <p className="font-semibold">{formatRupiah(item.amount)}</p>
              )}
              <p className="text-xs text-muted-foreground">
                {formatWIB(item.occurredAt, 'dd/MM/yyyy HH:mm')}
              </p>
            </div>
          </a>
        );
      })}
    </div>
  );
}
