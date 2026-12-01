import { and, count, desc, eq, ilike, or, sql } from 'drizzle-orm';

import { db } from '@/db';
import { pelanggan, tagihan, tarif, wilayah } from '@/db/schema';
import { TagihanStatus } from '@/lib/domain';

export interface TagihanRow {
  id: string;
  nomorTagihan: string;
  pelangganId: string;
  tarifId: string | null;
  periode: string;
  nominal: bigint;
  dibayar: bigint;
  status: string;
  jatuhTempo: Date;
  diterbitkanPada: Date | null;
  pelangganNama: string | null;
  pelangganKode: string | null;
  tarifNama: string | null;
  wilayahNama: string | null;
}

export interface TagihanListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  periode?: string;
  wilayahId?: string;
  isFieldOfficer?: boolean;
  userId?: string;
}

export interface TagihanListResult {
  rows: TagihanRow[];
  total: number;
  allPeriodes: Array<{ periode: string }>;
}

export async function listTagihan(params: TagihanListParams = {}): Promise<TagihanListResult> {
  const {
    page = 1,
    pageSize = 25,
    search,
    status,
    periode,
    wilayahId,
    isFieldOfficer = false,
    userId,
  } = params;
  const offset = (page - 1) * pageSize;

  const conditions = [];

  if (search) {
    conditions.push(
      or(
        ilike(tagihan.nomorTagihan, `%${search}%`),
        ilike(pelanggan.nama, `%${search}%`),
        ilike(pelanggan.nomorPelanggan, `%${search}%`)
      )
    );
  }
  if (status) {
    conditions.push(eq(tagihan.status, status as TagihanStatus));
  }
  if (periode) {
    conditions.push(eq(tagihan.periode, periode));
  }
  if (wilayahId) {
    conditions.push(eq(pelanggan.wilayahId, wilayahId));
  }

  if (isFieldOfficer && userId) {
    const [petugasWilayah] = await db
      .select({ wilayahId: pelanggan.wilayahId })
      .from(pelanggan)
      .where(eq(pelanggan.id, userId))
      .limit(1);
    if (petugasWilayah?.wilayahId) {
      conditions.push(eq(pelanggan.wilayahId, petugasWilayah.wilayahId));
    }
  }

  const whereClause = conditions.length > 0 ? conditions.reduce((acc, c) => sql`${acc} AND ${c}`) : undefined;

  const [rows, totalResult] = await Promise.all([
    db
      .select({
        id: tagihan.id,
        nomorTagihan: tagihan.nomorTagihan,
        pelangganId: tagihan.pelangganId,
        tarifId: tagihan.tarifId,
        periode: tagihan.periode,
        nominal: tagihan.nominal,
        dibayar: tagihan.dibayar,
        status: tagihan.status,
        jatuhTempo: tagihan.jatuhTempo,
        diterbitkanPada: tagihan.diterbitkanPada,
        pelangganNama: pelanggan.nama,
        pelangganKode: pelanggan.nomorPelanggan,
        tarifNama: tarif.nama,
        wilayahNama: wilayah.nama,
      })
      .from(tagihan)
      .leftJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
      .leftJoin(tarif, eq(tagihan.tarifId, tarif.id))
      .leftJoin(wilayah, eq(pelanggan.wilayahId, wilayah.id))
      .where(whereClause)
      .orderBy(desc(tagihan.diterbitkanPada))
      .limit(pageSize)
      .offset(offset),
    db.select({ count: count() }).from(tagihan).where(whereClause),
  ]);

  const allPeriodes = await db
    .selectDistinct({ periode: tagihan.periode })
    .from(tagihan)
    .orderBy(desc(tagihan.periode))
    .limit(24);

  return {
    rows: rows as unknown as TagihanRow[],
    total: totalResult[0]?.count ?? 0,
    allPeriodes,
  };
}
