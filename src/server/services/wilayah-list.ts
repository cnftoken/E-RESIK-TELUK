import { count, eq, ilike, or } from 'drizzle-orm';

import { db } from '@/db';
import { wilayah } from '@/db/schema';

export interface WilayahRow {
  id: string;
  kode: string;
  nama: string;
  level: number;
  parentId: string | null;
  isActive: boolean;
  createdAt: Date;
}

export interface WilayahListParams {
  page?: number;
  pageSize?: number;
  search?: string;
}

export interface WilayahListResult {
  rows: WilayahRow[];
  total: number;
}

export async function listWilayah(params: WilayahListParams = {}): Promise<WilayahListResult> {
  const { page = 1, pageSize = 25, search } = params;
  const offset = (page - 1) * pageSize;

  const whereClause = search
    ? or(ilike(wilayah.nama, `%${search}%`), ilike(wilayah.kode, `%${search}%`))
    : undefined;

  const [rows, totalResult] = await Promise.all([
    db
      .select({
        id: wilayah.id,
        kode: wilayah.kode,
        nama: wilayah.nama,
        level: wilayah.level,
        parentId: wilayah.parentId,
        isActive: wilayah.isActive,
        createdAt: wilayah.createdAt,
      })
      .from(wilayah)
      .where(whereClause)
      .orderBy(wilayah.level, wilayah.kode)
      .limit(pageSize)
      .offset(offset),
    db.select({ count: count() }).from(wilayah).where(whereClause),
  ]);

  return {
    rows: rows as unknown as WilayahRow[],
    total: totalResult[0]?.count ?? 0,
  };
}

export interface WilayahDropdown {
  id: string;
  nama: string;
}

export async function listWilayahDropdown(): Promise<WilayahDropdown[]> {
  return db.select({ id: wilayah.id, nama: wilayah.nama }).from(wilayah).orderBy(wilayah.nama);
}

export async function listActiveWilayahDropdown(): Promise<WilayahDropdown[]> {
  return db
    .select({ id: wilayah.id, nama: wilayah.nama })
    .from(wilayah)
    .where(eq(wilayah.isActive, true))
    .orderBy(wilayah.nama);
}
