import { count, desc, eq, ilike, or, sql } from 'drizzle-orm';

import { db } from '@/db';
import { setoran, users } from '@/db/schema';
import { SetoranStatus } from '@/lib/domain';

export interface SetoranRow {
  id: string;
  nomorSetoran: string;
  periode: string;
  totalNominal: bigint;
  totalDisetor: bigint | null;
  status: string;
  disetorPada: Date | null;
  diverifikasiPada: Date | null;
  petugasNama: string | null;
}

export interface SetoranListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  periode?: string;
  petugasId?: string;
}

export interface SetoranListResult {
  rows: SetoranRow[];
  total: number;
  periodeOptions: Array<{ periode: string }>;
}

export async function listSetoran(params: SetoranListParams = {}): Promise<SetoranListResult> {
  const { page = 1, pageSize = 25, search, status, periode, petugasId } = params;
  const offset = (page - 1) * pageSize;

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
  if (petugasId) {
    conditions.push(eq(setoran.petugasId, petugasId));
  }

  const whereClause =
    conditions.length > 0 ? conditions.reduce((acc, c) => sql`${acc} AND ${c}`) : undefined;

  const [rows, totalResult, periodeOptions] = await Promise.all([
    db
      .select({
        id: setoran.id,
        nomorSetoran: setoran.nomorSetoran,
        periode: setoran.periode,
        totalNominal: setoran.totalNominal,
        totalDisetor: setoran.totalDisetor,
        status: setoran.status,
        disetorPada: setoran.disetorPada,
        diverifikasiPada: setoran.diverifikasiPada,
        petugasNama: users.name,
      })
      .from(setoran)
      .leftJoin(users, eq(setoran.petugasId, users.id))
      .where(whereClause)
      .orderBy(desc(setoran.disetorPada))
      .limit(pageSize)
      .offset(offset),
    db.select({ count: count() }).from(setoran).where(whereClause),
    db
      .selectDistinct({ periode: setoran.periode })
      .from(setoran)
      .orderBy(desc(setoran.periode)),
  ]);

  return {
    rows: rows as unknown as SetoranRow[],
    total: totalResult[0]?.count ?? 0,
    periodeOptions,
  };
}
