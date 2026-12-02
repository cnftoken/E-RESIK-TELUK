import { count, desc, eq, ilike, or, sql } from 'drizzle-orm';

import { db } from '@/db';
import { pelanggan, tunggakan, users } from '@/db/schema';
import { TunggakanStatus } from '@/lib/domain';

export interface TunggakanRow {
  id: string;
  nomorTunggakan: string;
  pelangganId: string;
  totalNominal: bigint;
  status: string;
  ditagihPada: Date | null;
  lunasPada: Date | null;
  pelangganNama: string | null;
  pelangganKode: string | null;
  pelangganRt: string | null;
  pelangganRw: string | null;
  petugasNama: string | null;
}

export interface TunggakanListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  wilayahId?: string;
}

export interface TunggakanListResult {
  rows: TunggakanRow[];
  total: number;
}

export async function listTunggakan(
  params: TunggakanListParams = {}
): Promise<TunggakanListResult> {
  const { page = 1, pageSize = 25, search, status, wilayahId } = params;
  const offset = (page - 1) * pageSize;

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
  if (wilayahId) {
    conditions.push(eq(pelanggan.wilayahId, wilayahId));
  }

  const whereClause =
    conditions.length > 0 ? conditions.reduce((acc, c) => sql`${acc} AND ${c}`) : undefined;

  const [rows, totalResult] = await Promise.all([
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
      .limit(pageSize)
      .offset(offset),
    db
      .select({ count: count() })
      .from(tunggakan)
      .leftJoin(pelanggan, eq(tunggakan.pelangganId, pelanggan.id))
      .where(whereClause),
  ]);

  return {
    rows: rows as unknown as TunggakanRow[],
    total: totalResult[0]?.count ?? 0,
  };
}
