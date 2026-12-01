import { and, count, desc, eq, gte, lt, sql } from 'drizzle-orm';

import { db } from '@/db';
import { pembayaran, pelanggan, tagihan, wilayah } from '@/db/schema';
import { nowWIB } from '@/lib/wib';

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
  recentActivity: Array<{
    id: string;
    nominal: bigint;
    metode: string;
    dicatatPada: Date;
    pelangganNama: string;
    pelangganNomor: string;
  }>;
  topArrearsByWilayah: Array<{
    wilayahNama: string;
    wilayahKode: string;
    totalArrears: number;
    count: number;
  }>;
}

export interface DashboardParams {
  periode: string;
  wilayahId?: string;
}

export async function getWilayahList(): Promise<WilayahOption[]> {
  return db
    .select({ id: wilayah.id, nama: wilayah.nama, kode: wilayah.kode })
    .from(wilayah)
    .orderBy(wilayah.nama);
}

export async function getDashboardStats(params: DashboardParams): Promise<DashboardStats> {
  const { periode, wilayahId } = params;

  const wilayahFilter = wilayahId ? eq(pelanggan.wilayahId, wilayahId) : undefined;
  const periodeFilter = eq(tagihan.periode, periode);

  const todayStart = new Date(nowWIB().setHours(0, 0, 0, 0));
  const todayEnd = new Date(nowWIB().setHours(23, 59, 59, 999));

  const [year, month] = periode.split('-').map(Number);
  const lastYearStart = `${year - 1}-${String(month).padStart(2, '0')}`;

  const [
    activeCustomersResult,
    currentPeriodBillsResult,
    todayPaymentsResult,
    totalArrearsResult,
    revenueDataResult,
    recentActivityResult,
    topArrearsByWilayahResult,
  ] = await Promise.all([
    db
      .select({ count: count() })
      .from(pelanggan)
      .where(
        wilayahFilter
          ? and(eq(pelanggan.status, 'AKTIF'), wilayahFilter)
          : eq(pelanggan.status, 'AKTIF')
      ),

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

    db
      .select({
        periode: tagihan.periode,
        total: sql<number>`coalesce(sum(${tagihan.dibayar}), 0)`,
      })
      .from(tagihan)
      .innerJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
      .where(
        wilayahFilter
          ? and(gte(tagihan.periode, lastYearStart), wilayahFilter)
          : gte(tagihan.periode, lastYearStart)
      )
      .groupBy(tagihan.periode)
      .orderBy(tagihan.periode),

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
    recentActivity: recentActivityResult.map((r) => ({
      id: r.id,
      nominal: BigInt(r.nominal),
      metode: r.metode,
      dicatatPada: r.dicatatPada,
      pelangganNama: r.pelangganNama,
      pelangganNomor: r.pelangganNomor,
    })),
    topArrearsByWilayah: topArrearsByWilayahResult.map((r) => ({
      wilayahNama: r.wilayahNama,
      wilayahKode: r.wilayahKode,
      totalArrears: Number(r.totalArrears ?? 0),
      count: Number(r.count ?? 0),
    })),
  };
}
