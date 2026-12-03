import { and, eq, exists, gte, inArray, isNull, lt, ne, notExists, sql, sum } from 'drizzle-orm';

import { db } from '@/db';
import {
  kategori,
  pembayaran,
  pembayaranAlokasi,
  pembayaranAlokasiReversal,
  kegiatanPeserta,
  pelanggan,
  pengangkutan,
  penyuluhan,
  setoran,
  setoranPembayaran,
  tagihan,
  tunggakan,
  users,
  wilayah,
} from '@/db/schema';
import {
  PengangkutanStatus,
  PenyuluhanStatus,
  StatusPembayaran,
  TagihanStatus,
} from '@/lib/domain';
import { nowWIB, toUTC } from '@/lib/wib';
import type { ReportAccess } from '@/server/services/laporan-access';

export interface ReportFilters {
  periode: string;
  tanggalMulai: string;
  tanggalSelesai: string;
}

function dateBoundary(value: string, endExclusive = false): Date {
  const [year, month, day] = value.split('-').map(Number);
  return toUTC(new Date(year, month - 1, day + (endExclusive ? 1 : 0)));
}

function customerScope(access: ReportAccess, allowed: boolean) {
  if (!allowed || access.scope === 'none') return sql`false`;
  if (access.scope === 'all') return sql`true`;
  return eq(pelanggan.wilayahId, access.wilayahId!);
}

function operationScope(access: ReportAccess) {
  if (!access.operations || access.scope === 'none') return sql`false`;
  if (access.scope === 'all') return sql`true`;
  return eq(pengangkutan.targetWilayahId, access.wilayahId!);
}

export async function getReports(filters: ReportFilters, access: ReportAccess) {
  const paymentStart = dateBoundary(filters.tanggalMulai);
  const paymentEnd = dateBoundary(filters.tanggalSelesai, true);
  const currentWib = nowWIB();
  const today = toUTC(
    new Date(currentWib.getFullYear(), currentWib.getMonth(), currentWib.getDate())
  );

  const issuedStatuses = [TagihanStatus.TERBIT, TagihanStatus.SEBAGIAN, TagihanStatus.LUNAS];
  const validAllocation = notExists(
    db
      .select({ id: pembayaranAlokasiReversal.id })
      .from(pembayaranAlokasiReversal)
      .where(eq(pembayaranAlokasiReversal.pembayaranAlokasiId, pembayaranAlokasi.id))
  );

  const depositPaymentTotals = db
    .select({
      setoranId: setoranPembayaran.setoranId,
      nominal: sum(setoranPembayaran.nominal).as('nominal'),
    })
    .from(setoranPembayaran)
    .innerJoin(pembayaran, eq(setoranPembayaran.pembayaranId, pembayaran.id))
    .innerJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
    .where(
      and(
        eq(pembayaran.status, StatusPembayaran.AKTIF),
        eq(pembayaran.metode, 'tunai'),
        customerScope(access, access.deposits)
      )
    )
    .groupBy(setoranPembayaran.setoranId)
    .as('deposit_payment_totals');

  const [
    revenueBills,
    revenueAllocations,
    arrearsRows,
    paymentRows,
    monthlyPaymentRows,
    customerRows,
    depositRows,
    operationRows,
    educationRows,
    collectionRows,
  ] = await Promise.all([
    db
      .select({
        periode: tagihan.periode,
        wilayah: wilayah.nama,
        kategori: kategori.nama,
        totalTagihan: sum(tagihan.nominal),
      })
      .from(tagihan)
      .innerJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
      .innerJoin(wilayah, eq(pelanggan.wilayahId, wilayah.id))
      .innerJoin(kategori, eq(pelanggan.kategoriId, kategori.id))
      .where(
        and(
          eq(tagihan.periode, filters.periode),
          inArray(tagihan.status, issuedStatuses),
          customerScope(access, access.revenue)
        )
      )
      .groupBy(tagihan.periode, wilayah.nama, kategori.nama)
      .orderBy(wilayah.nama, kategori.nama),

    db
      .select({
        periode: tagihan.periode,
        wilayah: wilayah.nama,
        kategori: kategori.nama,
        realisasi: sum(pembayaranAlokasi.nominal),
      })
      .from(pembayaranAlokasi)
      .innerJoin(tagihan, eq(pembayaranAlokasi.tagihanId, tagihan.id))
      .innerJoin(pembayaran, eq(pembayaranAlokasi.pembayaranId, pembayaran.id))
      .innerJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
      .innerJoin(wilayah, eq(pelanggan.wilayahId, wilayah.id))
      .innerJoin(kategori, eq(pelanggan.kategoriId, kategori.id))
      .where(
        and(
          eq(tagihan.periode, filters.periode),
          inArray(tagihan.status, issuedStatuses),
          eq(pembayaran.status, StatusPembayaran.AKTIF),
          validAllocation,
          customerScope(access, access.revenue)
        )
      )
      .groupBy(tagihan.periode, wilayah.nama, kategori.nama),

    db
      .select({
        wilayah: wilayah.nama,
        bucket: sql<string>`case
          when ${tagihan.jatuhTempo} >= ${today}::timestamptz - interval '30 days' then '1-30'
          when ${tagihan.jatuhTempo} >= ${today}::timestamptz - interval '60 days' then '31-60'
          when ${tagihan.jatuhTempo} >= ${today}::timestamptz - interval '90 days' then '61-90'
          else '>90'
        end`,
        jumlah: sql<number>`count(*)::int`,
        sisa: sql<string>`coalesce(sum(${tagihan.nominal} - ${tagihan.dibayar}), 0)::text`,
      })
      .from(tagihan)
      .innerJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
      .innerJoin(wilayah, eq(pelanggan.wilayahId, wilayah.id))
      .where(
        and(
          inArray(tagihan.status, [TagihanStatus.TERBIT, TagihanStatus.SEBAGIAN]),
          lt(tagihan.jatuhTempo, today),
          sql`${tagihan.nominal} > ${tagihan.dibayar}`,
          customerScope(access, access.arrears)
        )
      )
      .groupBy(wilayah.nama, sql`2`)
      .orderBy(wilayah.nama, sql`2`),

    db
      .select({
        tanggal: sql<string>`to_char(${pembayaran.dicatatPada} at time zone 'Asia/Jakarta', 'YYYY-MM-DD')`,
        metode: pembayaran.metode,
        jumlah: sql<number>`count(*)::int`,
        total: sql<string>`coalesce(sum(${pembayaran.nominal}), 0)::text`,
      })
      .from(pembayaran)
      .innerJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
      .where(
        and(
          eq(pembayaran.status, StatusPembayaran.AKTIF),
          gte(pembayaran.dicatatPada, paymentStart),
          lt(pembayaran.dicatatPada, paymentEnd),
          customerScope(access, access.payments)
        )
      )
      .groupBy(sql`1`, pembayaran.metode)
      .orderBy(sql`1`, pembayaran.metode),

    db
      .select({
        bulan: sql<string>`to_char(${pembayaran.dicatatPada} at time zone 'Asia/Jakarta', 'YYYY-MM')`,
        metode: pembayaran.metode,
        jumlah: sql<number>`count(*)::int`,
        total: sql<string>`coalesce(sum(${pembayaran.nominal}), 0)::text`,
      })
      .from(pembayaran)
      .innerJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
      .where(
        and(
          eq(pembayaran.status, StatusPembayaran.AKTIF),
          gte(pembayaran.dicatatPada, paymentStart),
          lt(pembayaran.dicatatPada, paymentEnd),
          customerScope(access, access.payments)
        )
      )
      .groupBy(sql`1`, pembayaran.metode)
      .orderBy(sql`1`, pembayaran.metode),

    db
      .select({
        wilayah: wilayah.nama,
        kategori: kategori.nama,
        status: pelanggan.status,
        jumlah: sql<number>`count(*)::int`,
      })
      .from(pelanggan)
      .innerJoin(wilayah, eq(pelanggan.wilayahId, wilayah.id))
      .innerJoin(kategori, eq(pelanggan.kategoriId, kategori.id))
      .where(customerScope(access, access.customers))
      .groupBy(wilayah.nama, kategori.nama, pelanggan.status)
      .orderBy(wilayah.nama, kategori.nama, pelanggan.status),

    db
      .select({
        petugasId: setoran.petugasId,
        petugas: users.name,
        periode: setoran.periode,
        jumlahSetoran: sql<number>`count(distinct ${setoran.id})::int`,
        nominalSetoran: sql<string>`coalesce(sum(${depositPaymentTotals.nominal}), 0)::text`,
        nominalDisetor: sql<string>`coalesce(sum(${setoran.totalDisetor}), 0)::text`,
      })
      .from(setoran)
      .leftJoin(users, eq(setoran.petugasId, users.id))
      .leftJoin(depositPaymentTotals, eq(depositPaymentTotals.setoranId, setoran.id))
      .where(
        and(
          gte(setoran.disetorPada, paymentStart),
          lt(setoran.disetorPada, paymentEnd),
          access.deposits && access.scope === 'all'
            ? sql`true`
            : access.deposits && access.scope === 'wilayah'
              ? exists(
                  db
                    .select({ id: setoranPembayaran.id })
                    .from(setoranPembayaran)
                    .innerJoin(pembayaran, eq(setoranPembayaran.pembayaranId, pembayaran.id))
                    .innerJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
                    .where(
                      and(
                        eq(setoranPembayaran.setoranId, setoran.id),
                        eq(pelanggan.wilayahId, access.wilayahId!)
                      )
                    )
                )
              : sql`false`
        )
      )
      .groupBy(setoran.petugasId, users.name, setoran.periode)
      .orderBy(users.name, setoran.periode),

    db
      .select({
        wilayah: sql<string>`coalesce(${wilayah.nama}, 'Tidak diketahui')`,
        bulan: sql<string>`to_char(${pengangkutan.tanggal} at time zone 'Asia/Jakarta', 'YYYY-MM')`,
        jumlahJadwal: sql<number>`count(*)::int`,
        jumlahSelesai: sql<number>`count(*) filter (
          where ${pengangkutan.status} = 'selesai'
            or ${pengangkutan.realisasiStatus} = 'selesai'
        )::int`,
        jumlahSebagian: sql<number>`count(*) filter (
          where ${pengangkutan.realisasiStatus} = 'sebagian'
        )::int`,
        jumlahBatal: sql<number>`count(*) filter (
          where ${pengangkutan.status} = 'dibatalkan'
            or ${pengangkutan.realisasiStatus} = 'batal'
        )::int`,
        persentaseRealisasi: sql<number>`round(
          count(*) filter (
            where ${pengangkutan.status} = 'selesai'
              or ${pengangkutan.realisasiStatus} in ('selesai', 'sebagian')
          ) * 100.0 / nullif(count(*), 0),
          2
        )::float`,
        jumlahDokumentasi: sql<number>`coalesce(sum(jsonb_array_length(${pengangkutan.dokumentasi})), 0)::int`,
      })
      .from(pengangkutan)
      .leftJoin(wilayah, eq(pengangkutan.targetWilayahId, wilayah.id))
      .where(
        and(
          gte(pengangkutan.tanggal, paymentStart),
          lt(pengangkutan.tanggal, paymentEnd),
          ne(pengangkutan.status, PengangkutanStatus.DRAFT),
          operationScope(access)
        )
      )
      .groupBy(wilayah.nama, sql`2`)
      .orderBy(sql`2`, wilayah.nama),

    db
      .select({
        status: penyuluhan.status,
        bulan: sql<string>`to_char(${penyuluhan.tanggal} at time zone 'Asia/Jakarta', 'YYYY-MM')`,
        jumlahKegiatan: sql<number>`count(*)::int`,
        jumlahSelesai: sql<number>`count(*) filter (where ${penyuluhan.status} = 'selesai')::int`,
        jumlahPeserta: sql<number>`(
          coalesce(sum(cardinality(${penyuluhan.pesertaIds})), 0)
          + coalesce(sum((
            select count(*) from ${kegiatanPeserta}
            where ${kegiatanPeserta.kegiatanId} = ${penyuluhan.id}
          )), 0)
        )::int`,
        jumlahDokumentasi: sql<number>`coalesce(sum(jsonb_array_length(${penyuluhan.dokumentasi})), 0)::int`,
      })
      .from(penyuluhan)
      .where(
        and(
          gte(penyuluhan.tanggal, paymentStart),
          lt(penyuluhan.tanggal, paymentEnd),
          access.education
            ? inArray(penyuluhan.status, [
                PenyuluhanStatus.TERJADWAL,
                PenyuluhanStatus.BERLANGSUNG,
                PenyuluhanStatus.SELESAI,
                PenyuluhanStatus.DIBATALKAN,
              ])
            : sql`false`
        )
      )
      .groupBy(penyuluhan.status, sql`2`)
      .orderBy(sql`2`, penyuluhan.status),

    db
      .select({
        petugasId: tunggakan.ditagihOleh,
        petugas: users.name,
        jumlahKasus: sql<number>`count(*)::int`,
        totalTertagih: sql<string>`coalesce(sum(${tunggakan.totalNominal}), 0)::text`,
      })
      .from(tunggakan)
      .innerJoin(pelanggan, eq(tunggakan.pelangganId, pelanggan.id))
      .leftJoin(users, eq(tunggakan.ditagihOleh, users.id))
      .where(
        and(
          gte(tunggakan.ditagihPada, paymentStart),
          lt(tunggakan.ditagihPada, paymentEnd),
          isNull(tunggakan.lunasPada),
          inArray(tunggakan.status, ['terbuka', 'dalam_penagihan']),
          customerScope(access, access.collections)
        )
      )
      .groupBy(tunggakan.ditagihOleh, users.name)
      .orderBy(users.name),
  ]);

  const allocationByKey = new Map(
    revenueAllocations.map((row) => [
      [row.periode, row.wilayah, row.kategori].join('|'),
      String(row.realisasi ?? '0'),
    ])
  );

  return {
    revenue: revenueBills.map((row) => {
      const totalTagihan = String(row.totalTagihan ?? '0');
      const realisasi =
        allocationByKey.get([row.periode, row.wilayah, row.kategori].join('|')) ?? '0';
      const total = BigInt(totalTagihan);
      const paid = BigInt(realisasi);
      const persentase = total > 0n ? Number((paid * 10_000n) / total) / 100 : 0;
      return {
        ...row,
        totalTagihan,
        realisasi,
        persentase,
      };
    }),
    arrears: arrearsRows,
    payments: paymentRows,
    monthlyPayments: monthlyPaymentRows,
    customers: customerRows,
    deposits: depositRows,
    collections: collectionRows,
    operations: operationRows,
    education: educationRows,
  };
}

export async function countReportRows(
  filters: ReportFilters,
  access: ReportAccess
): Promise<number> {
  const reports = await getReports(filters, access);
  return (
    reports.revenue.length +
    reports.arrears.length +
    reports.payments.length +
    reports.monthlyPayments.length +
    reports.customers.length +
    reports.deposits.length +
    reports.collections.length +
    reports.operations.length +
    reports.education.length
  );
}
