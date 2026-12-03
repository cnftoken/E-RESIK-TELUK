import { fromZonedTime } from 'date-fns-tz';
import { and, asc, count, desc, eq, gt, gte, inArray, lt, lte, or, sql } from 'drizzle-orm';

import { db } from '@/db';
import {
  bukuKas,
  kegiatanPeserta,
  keluhan,
  kendalaOperasional,
  pembayaran,
  pelanggan,
  pengangkutan,
  penyuluhan,
  setoran,
  setoranPembayaran,
  tagihan,
  users,
  wilayah,
} from '@/db/schema';
import {
  KendalaOperasionalStatus,
  KeluhanKategori,
  KeluhanStatus,
  PengangkutanStatus,
  PelangganStatus,
  PengangkutanRealisasiStatus,
  PenyuluhanStatus,
  StatusPembayaran,
  SetoranStatus,
  TagihanStatus,
} from '@/lib/domain';
import { STATUS_LABELS } from '@/lib/domain/labels';
import { formatWIB, getCurrentPeriod, WIB_TIMEZONE } from '@/lib/wib';

export interface WilayahOption {
  id: string;
  nama: string;
  kode: string;
}

export interface DashboardStats {
  activeCustomers: number;
  currentBills: { total: number; paid: number; count: number };
  todayPayments: { total: number; count: number };
  totalArrears: { total: number; count: number };
  revenueByPeriode: Array<{ periode: string; total: number }>;
  recentActivity: DashboardActivity[];
  topArrearsByWilayah: Array<{
    wilayahNama: string;
    wilayahKode: string;
    totalArrears: number;
    count: number;
  }>;
}

export interface DashboardActivity {
  id: string;
  kind: 'pembayaran' | 'tagihan' | 'keluhan' | 'setoran';
  occurredAt: Date;
  title: string;
  detail: string;
  href: string;
  amount?: bigint;
}

export interface OperationalDashboardStats {
  openIssueCount: number;
  openIssues: Array<{
    id: string;
    judul: string;
    status: string;
    createdAt: Date;
    wilayahNama: string;
  }>;
  todayScheduleCount: number;
  todayRealizedCount: number;
  upcomingSchedules: Array<{
    id: string;
    nomorJadwal: string;
    tanggal: Date;
    rute: string;
    realisasiStatus: string | null;
  }>;
}

export interface EducationDashboardStats {
  draftCount: number;
  scheduledCount: number;
  ongoingCount: number;
  upcomingActivities: Array<{
    id: string;
    nomorKegiatan: string;
    judul: string;
    jenis: string;
    tanggal: Date;
    lokasi: string | null;
    pesertaCount: number;
  }>;
}

export interface CashDashboardStats {
  periode: string;
  saldoAkhir: number;
  status: string;
}

export interface SetoranDashboardStats {
  pendingCount: number;
  differenceCount: number;
}

export interface ComplaintDashboardStats {
  newCount: number;
  inProgressCount: number;
}

export interface DashboardAccess {
  customers: boolean;
  bills: boolean;
  payments: boolean;
  arrears: boolean;
  complaints: boolean;
  complaintCategories?: readonly KeluhanKategori[];
  deposits: boolean;
  depositOwnerId?: string;
}

export interface DashboardParams {
  periode: string;
  wilayahId?: string;
}

const OPEN_INVOICE_STATUSES = [TagihanStatus.TERBIT, TagihanStatus.SEBAGIAN] as const;
const BILLABLE_INVOICE_STATUSES = [
  TagihanStatus.TERBIT,
  TagihanStatus.SEBAGIAN,
  TagihanStatus.LUNAS,
] as const;
const OPEN_OPERATIONAL_ISSUE_STATUSES = [
  KendalaOperasionalStatus.BUKA,
  KendalaOperasionalStatus.DITANGANI,
] as const;
const ACTIVE_SCHEDULE_STATUSES = [
  PengangkutanStatus.DIPUBLIKASIKAN,
  PengangkutanStatus.SELESAI,
] as const;

export function getDashboardPeriodOptions(currentPeriod = getCurrentPeriod()): string[] {
  const [year, month] = currentPeriod.split('-').map(Number);
  const currentMonth = year * 12 + month - 1;

  return Array.from({ length: 12 }, (_, offset) => {
    const absoluteMonth = currentMonth - offset;
    const periodYear = Math.floor(absoluteMonth / 12);
    const periodMonth = (absoluteMonth % 12) + 1;
    return `${periodYear}-${String(periodMonth).padStart(2, '0')}`;
  });
}

function getWibDayBounds(now: Date): { start: Date; end: Date } {
  const date = formatWIB(now, 'yyyy-MM-dd');
  const [year, month, day] = date.split('-').map(Number);
  const nextDate = new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);

  return {
    start: fromZonedTime(`${date}T00:00:00`, WIB_TIMEZONE),
    end: fromZonedTime(`${nextDate}T00:00:00`, WIB_TIMEZONE),
  };
}

export async function getWilayahList(wilayahId?: string): Promise<WilayahOption[]> {
  return db
    .select({ id: wilayah.id, nama: wilayah.nama, kode: wilayah.kode })
    .from(wilayah)
    .where(wilayahId ? eq(wilayah.id, wilayahId) : undefined)
    .orderBy(wilayah.nama);
}

export async function getDashboardStats(
  params: DashboardParams,
  access: DashboardAccess
): Promise<DashboardStats> {
  const { periode, wilayahId } = params;
  const now = new Date();
  const { start: todayStart, end: todayEnd } = getWibDayBounds(now);
  const wilayahFilter = wilayahId ? eq(pelanggan.wilayahId, wilayahId) : undefined;
  const currentBillsFilter = and(
    eq(tagihan.periode, periode),
    inArray(tagihan.status, [...BILLABLE_INVOICE_STATUSES]),
    wilayahFilter
  );
  const overdueFilter = and(
    inArray(tagihan.status, [...OPEN_INVOICE_STATUSES]),
    lt(tagihan.jatuhTempo, now),
    gt(tagihan.nominal, tagihan.dibayar),
    wilayahFilter
  );
  const firstRevenuePeriod = getDashboardPeriodOptions(periode).at(-1)!;

  const [
    activeCustomersResult,
    currentPeriodBillsResult,
    todayPaymentsResult,
    totalArrearsResult,
    revenueDataResult,
    topArrearsByWilayahResult,
    paymentActivity,
    billActivity,
    complaintActivity,
    depositActivity,
  ] = await Promise.all([
    access.customers
      ? db
          .select({ count: count() })
          .from(pelanggan)
          .where(
            wilayahFilter
              ? and(eq(pelanggan.status, PelangganStatus.AKTIF), wilayahFilter)
              : eq(pelanggan.status, PelangganStatus.AKTIF)
          )
      : Promise.resolve([{ count: 0 }]),

    access.bills
      ? db
          .select({
            total: sql<number>`coalesce(sum(${tagihan.nominal}), 0)`,
            paid: sql<number>`coalesce(sum(${tagihan.dibayar}), 0)`,
            count: count(),
          })
          .from(tagihan)
          .innerJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
          .where(currentBillsFilter)
      : Promise.resolve([]),

    access.payments
      ? db
          .select({
            total: sql<number>`coalesce(sum(${pembayaran.nominal}), 0)`,
            count: count(),
          })
          .from(pembayaran)
          .innerJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
          .where(
            and(
              eq(pembayaran.status, StatusPembayaran.AKTIF),
              gte(pembayaran.dicatatPada, todayStart),
              lt(pembayaran.dicatatPada, todayEnd),
              wilayahFilter
            )
          )
      : Promise.resolve([]),

    access.arrears
      ? db
          .select({
            total: sql<number>`coalesce(sum(${tagihan.nominal} - ${tagihan.dibayar}), 0)`,
            count: count(),
          })
          .from(tagihan)
          .innerJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
          .where(overdueFilter)
      : Promise.resolve([]),

    access.payments || access.bills
      ? db
          .select({
            periode: tagihan.periode,
            total: sql<number>`coalesce(sum(${tagihan.dibayar}), 0)`,
          })
          .from(tagihan)
          .innerJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
          .where(
            and(
              gte(tagihan.periode, firstRevenuePeriod),
              lte(tagihan.periode, periode),
              inArray(tagihan.status, [...BILLABLE_INVOICE_STATUSES]),
              wilayahFilter
            )
          )
          .groupBy(tagihan.periode)
          .orderBy(tagihan.periode)
      : Promise.resolve([]),

    access.arrears
      ? db
          .select({
            wilayahNama: wilayah.nama,
            wilayahKode: wilayah.kode,
            totalArrears: sql<number>`coalesce(sum(${tagihan.nominal} - ${tagihan.dibayar}), 0)`,
            count: count(),
          })
          .from(tagihan)
          .innerJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
          .innerJoin(wilayah, eq(pelanggan.wilayahId, wilayah.id))
          .where(overdueFilter)
          .groupBy(wilayah.id, wilayah.nama, wilayah.kode)
          .orderBy(desc(sql`coalesce(sum(${tagihan.nominal} - ${tagihan.dibayar}), 0)`))
          .limit(10)
      : Promise.resolve([]),

    access.payments
      ? db
          .select({
            id: pembayaran.id,
            nomor: pembayaran.nomorPembayaran,
            nominal: pembayaran.nominal,
            metode: pembayaran.metode,
            status: pembayaran.status,
            occurredAt: pembayaran.dicatatPada,
            pelangganNama: pelanggan.nama,
          })
          .from(pembayaran)
          .innerJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
          .where(wilayahFilter ? wilayahFilter : undefined)
          .orderBy(desc(pembayaran.dicatatPada))
          .limit(20)
      : Promise.resolve([]),

    access.bills
      ? db
          .select({
            id: tagihan.id,
            nomor: tagihan.nomorTagihan,
            periode: tagihan.periode,
            nominal: tagihan.nominal,
            status: tagihan.status,
            occurredAt: tagihan.createdAt,
            pelangganNama: pelanggan.nama,
          })
          .from(tagihan)
          .innerJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
          .where(wilayahFilter ? wilayahFilter : undefined)
          .orderBy(desc(tagihan.createdAt))
          .limit(20)
      : Promise.resolve([]),

    access.complaints && (access.complaintCategories?.length ?? 0) > 0
      ? db
          .select({
            id: keluhan.id,
            nomor: keluhan.nomorTiket,
            judul: keluhan.judul,
            status: keluhan.status,
            occurredAt: keluhan.createdAt,
            pelangganNama: pelanggan.nama,
          })
          .from(keluhan)
          .innerJoin(pelanggan, eq(keluhan.pelangganId, pelanggan.id))
          .where(
            and(
              inArray(keluhan.kategori, [...(access.complaintCategories ?? [])]),
              wilayahFilter
            )
          )
          .orderBy(desc(keluhan.createdAt))
          .limit(20)
      : Promise.resolve([]),

    access.deposits
      ? db
          .select({
            id: setoran.id,
            nomor: setoran.nomorSetoran,
            status: setoran.status,
            nominal: setoran.totalNominal,
            occurredAt: setoran.createdAt,
            petugasNama: users.name,
          })
          .from(setoran)
          .leftJoin(users, eq(setoran.petugasId, users.id))
          .where(
            and(
              getSetoranWilayahFilter(wilayahId),
              access.depositOwnerId ? eq(setoran.petugasId, access.depositOwnerId) : undefined
            )
          )
          .orderBy(desc(setoran.createdAt))
          .limit(20)
      : Promise.resolve([]),
  ]);

  const recentActivity: DashboardActivity[] = [
    ...paymentActivity.map((item) => ({
      id: item.id,
      kind: 'pembayaran' as const,
      occurredAt: item.occurredAt,
      title:
        item.status === StatusPembayaran.DIBATALKAN
          ? 'Pembayaran dibatalkan'
          : 'Pembayaran dicatat',
      detail: `${item.nomor} · ${item.pelangganNama} · ${STATUS_LABELS[item.metode] ?? item.metode}`,
      href: `/pembayaran/${item.id}`,
      amount: item.nominal,
    })),
    ...billActivity.map((item) => ({
      id: item.id,
      kind: 'tagihan' as const,
      occurredAt: item.occurredAt,
      title: 'Tagihan diperbarui',
      detail: `${item.nomor} · ${item.pelangganNama} · ${item.periode} · ${STATUS_LABELS[item.status] ?? item.status}`,
      href: `/tagihan/${item.id}`,
      amount: item.nominal,
    })),
    ...complaintActivity.map((item) => ({
      id: item.id,
      kind: 'keluhan' as const,
      occurredAt: item.occurredAt,
      title: 'Pengaduan dibuat',
      detail: `${item.nomor} · ${item.pelangganNama} · ${STATUS_LABELS[item.status] ?? item.status}`,
      href: `/keluhan/${item.id}`,
    })),
    ...depositActivity.map((item) => ({
      id: item.id,
      kind: 'setoran' as const,
      occurredAt: item.occurredAt,
      title: 'Setoran diajukan',
      detail: `${item.nomor} · ${item.petugasNama ?? 'Petugas'} · ${STATUS_LABELS[item.status] ?? item.status}`,
      href: `/setoran/${item.id}`,
      amount: item.nominal,
    })),
  ]
    .sort((left, right) => right.occurredAt.getTime() - left.occurredAt.getTime())
    .slice(0, 20);

  return {
    activeCustomers: Number(activeCustomersResult[0]?.count ?? 0),
    currentBills: {
      total: Number(currentPeriodBillsResult[0]?.total ?? 0),
      paid: Number(currentPeriodBillsResult[0]?.paid ?? 0),
      count: Number(currentPeriodBillsResult[0]?.count ?? 0),
    },
    todayPayments: {
      total: Number(todayPaymentsResult[0]?.total ?? 0),
      count: Number(todayPaymentsResult[0]?.count ?? 0),
    },
    totalArrears: {
      total: Number(totalArrearsResult[0]?.total ?? 0),
      count: Number(totalArrearsResult[0]?.count ?? 0),
    },
    revenueByPeriode: revenueDataResult.map((r) => ({
      periode: r.periode,
      total: Number(r.total ?? 0),
    })),
    recentActivity,
    topArrearsByWilayah: topArrearsByWilayahResult.map((r) => ({
      wilayahNama: r.wilayahNama,
      wilayahKode: r.wilayahKode,
      totalArrears: Number(r.totalArrears ?? 0),
      count: Number(r.count ?? 0),
    })),
  };
}

export async function getOperationalDashboardStats(
  wilayahId?: string,
  now: Date = new Date()
): Promise<OperationalDashboardStats> {
  const { start: todayStart, end: todayEnd } = getWibDayBounds(now);
  const activeIssuesFilter = and(
    wilayahId ? eq(kendalaOperasional.wilayahId, wilayahId) : undefined,
    inArray(kendalaOperasional.status, [...OPEN_OPERATIONAL_ISSUE_STATUSES])
  );
  const todaySchedulesFilter = and(
    wilayahId ? eq(pengangkutan.targetWilayahId, wilayahId) : undefined,
    inArray(pengangkutan.status, [...ACTIVE_SCHEDULE_STATUSES]),
    gte(pengangkutan.tanggal, todayStart),
    lt(pengangkutan.tanggal, todayEnd)
  );
  const [issueCount, openIssues, todayScheduleCount, todayRealizedCount, upcomingSchedules] =
    await Promise.all([
      db.select({ count: count() }).from(kendalaOperasional).where(activeIssuesFilter),
      db
        .select({
          id: kendalaOperasional.id,
          judul: kendalaOperasional.judul,
          status: kendalaOperasional.status,
          createdAt: kendalaOperasional.createdAt,
          wilayahNama: wilayah.nama,
        })
        .from(kendalaOperasional)
        .innerJoin(wilayah, eq(kendalaOperasional.wilayahId, wilayah.id))
        .where(activeIssuesFilter)
        .orderBy(desc(kendalaOperasional.createdAt))
        .limit(10),
      db.select({ count: count() }).from(pengangkutan).where(todaySchedulesFilter),
      db
        .select({ count: count() })
        .from(pengangkutan)
        .where(
          and(
            todaySchedulesFilter,
            inArray(pengangkutan.realisasiStatus, [
              PengangkutanRealisasiStatus.SELESAI,
              PengangkutanRealisasiStatus.SEBAGIAN,
            ])
          )
        ),
      db
        .select({
          id: pengangkutan.id,
          nomorJadwal: pengangkutan.nomorJadwal,
          tanggal: pengangkutan.tanggal,
          rute: pengangkutan.rute,
          realisasiStatus: pengangkutan.realisasiStatus,
        })
        .from(pengangkutan)
        .where(
          and(
            wilayahId ? eq(pengangkutan.targetWilayahId, wilayahId) : undefined,
            eq(pengangkutan.status, PengangkutanStatus.DIPUBLIKASIKAN),
            gte(pengangkutan.tanggal, now)
          )
        )
        .orderBy(asc(pengangkutan.tanggal))
        .limit(5),
    ]);

  return {
    openIssueCount: Number(issueCount[0]?.count ?? 0),
    openIssues,
    todayScheduleCount: Number(todayScheduleCount[0]?.count ?? 0),
    todayRealizedCount: Number(todayRealizedCount[0]?.count ?? 0),
    upcomingSchedules,
  };
}

function getSetoranWilayahFilter(wilayahId?: string) {
  if (!wilayahId) return undefined;
  return sql`exists (
    select 1
    from ${setoranPembayaran}
    inner join ${pembayaran} on ${pembayaran.id} = ${setoranPembayaran.pembayaranId}
    inner join ${pelanggan} on ${pelanggan.id} = ${pembayaran.pelangganId}
    where ${setoranPembayaran.setoranId} = ${setoran.id}
      and ${pelanggan.wilayahId} = ${wilayahId}
  )`;
}

export async function getSetoranDashboardStats(
  periode: string,
  wilayahId?: string
): Promise<SetoranDashboardStats> {
  const [result] = await db
    .select({
      pendingCount: sql<number>`count(*) filter (where ${setoran.status} = ${SetoranStatus.DIAJUKAN})`,
      differenceCount: sql<number>`count(*) filter (where ${setoran.status} = ${SetoranStatus.SELISIH})`,
    })
    .from(setoran)
    .where(
      and(
        eq(setoran.periode, periode),
        inArray(setoran.status, [SetoranStatus.DIAJUKAN, SetoranStatus.SELISIH]),
        getSetoranWilayahFilter(wilayahId)
      )
    );

  return {
    pendingCount: Number(result?.pendingCount ?? 0),
    differenceCount: Number(result?.differenceCount ?? 0),
  };
}

export async function getComplaintDashboardStats(
  wilayahId: string | undefined,
  kategori: readonly KeluhanKategori[]
): Promise<ComplaintDashboardStats> {
  if (kategori.length === 0) return { newCount: 0, inProgressCount: 0 };
  const [result] = await db
    .select({
      newCount: sql<number>`count(*) filter (where ${keluhan.status} = ${KeluhanStatus.BARU})`,
      inProgressCount: sql<number>`count(*) filter (where ${keluhan.status} = ${KeluhanStatus.DIPROSES})`,
    })
    .from(keluhan)
    .innerJoin(pelanggan, eq(keluhan.pelangganId, pelanggan.id))
    .where(
      and(
        inArray(keluhan.status, [KeluhanStatus.BARU, KeluhanStatus.DIPROSES]),
        inArray(keluhan.kategori, [...kategori]),
        wilayahId ? eq(pelanggan.wilayahId, wilayahId) : undefined
      )
    );

  return {
    newCount: Number(result?.newCount ?? 0),
    inProgressCount: Number(result?.inProgressCount ?? 0),
  };
}

export async function getCashDashboardStats(
  periode = getCurrentPeriod()
): Promise<CashDashboardStats> {
  const [cashBook] = await db
    .select({ saldoAkhir: bukuKas.saldoAkhir, status: bukuKas.status })
    .from(bukuKas)
    .where(eq(bukuKas.periode, periode))
    .limit(1);

  return {
    periode,
    saldoAkhir: Number(cashBook?.saldoAkhir ?? 0n),
    status: cashBook?.status ?? 'belum_dibuka',
  };
}

export async function getEducationDashboardStats(
  now: Date = new Date()
): Promise<EducationDashboardStats> {
  const [statusCounts, upcomingActivities] = await Promise.all([
    db
      .select({ status: penyuluhan.status, count: count() })
      .from(penyuluhan)
      .groupBy(penyuluhan.status),
    db
      .select({
        id: penyuluhan.id,
        nomorKegiatan: penyuluhan.nomorKegiatan,
        judul: penyuluhan.judul,
        jenis: penyuluhan.jenis,
        tanggal: penyuluhan.tanggal,
        lokasi: penyuluhan.lokasi,
        pesertaCount: sql<number>`(
          select count(*)::int from ${kegiatanPeserta}
          where ${kegiatanPeserta.kegiatanId} = ${penyuluhan.id}
        )`,
      })
      .from(penyuluhan)
      .where(
        or(
          and(gte(penyuluhan.tanggal, now), eq(penyuluhan.status, PenyuluhanStatus.TERJADWAL)),
          eq(penyuluhan.status, PenyuluhanStatus.BERLANGSUNG)
        )
      )
      .orderBy(asc(penyuluhan.tanggal))
      .limit(5),
  ]);
  const countByStatus = new Map(statusCounts.map((item) => [item.status, Number(item.count)]));

  return {
    draftCount: countByStatus.get(PenyuluhanStatus.DRAFT) ?? 0,
    scheduledCount: countByStatus.get(PenyuluhanStatus.TERJADWAL) ?? 0,
    ongoingCount: countByStatus.get(PenyuluhanStatus.BERLANGSUNG) ?? 0,
    upcomingActivities: upcomingActivities.map((activity) => ({
      ...activity,
      pesertaCount: Number(activity.pesertaCount),
    })),
  };
}
