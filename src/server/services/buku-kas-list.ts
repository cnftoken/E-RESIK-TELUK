import { count, desc, eq, ilike, sql } from 'drizzle-orm';

import { db } from '@/db';
import { bukuKas } from '@/db/schema';
import { BukuKasStatus } from '@/lib/domain';

export interface BukuKasRow {
  id: string;
  periode: string;
  saldoAwal: bigint;
  totalPemasukan: bigint;
  totalPengeluaran: bigint;
  saldoAkhir: bigint;
  status: string;
  ditutupPada: Date | null;
  dibukaPada: Date | null;
}

export interface BukuKasListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
}

export interface BukuKasListResult {
  rows: BukuKasRow[];
  total: number;
}

export async function listBukuKas(params: BukuKasListParams = {}): Promise<BukuKasListResult> {
  const { page = 1, pageSize = 25, search, status } = params;
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (search) {
    conditions.push(ilike(bukuKas.periode, `%${search}%`));
  }
  if (status) {
    conditions.push(eq(bukuKas.status, status as BukuKasStatus));
  }

  const whereClause =
    conditions.length > 0 ? conditions.reduce((acc, c) => sql`${acc} AND ${c}`) : undefined;

  const [rows, totalResult] = await Promise.all([
    db
      .select({
        id: bukuKas.id,
        periode: bukuKas.periode,
        saldoAwal: bukuKas.saldoAwal,
        totalPemasukan: bukuKas.totalPemasukan,
        totalPengeluaran: bukuKas.totalPengeluaran,
        saldoAkhir: bukuKas.saldoAkhir,
        status: bukuKas.status,
        ditutupPada: bukuKas.ditutupPada,
        dibukaPada: bukuKas.dibukaPada,
      })
      .from(bukuKas)
      .where(whereClause)
      .orderBy(desc(bukuKas.periode))
      .limit(pageSize)
      .offset(offset),
    db.select({ count: count() }).from(bukuKas).where(whereClause),
  ]);

  return {
    rows: rows as unknown as BukuKasRow[],
    total: totalResult[0]?.count ?? 0,
  };
}
