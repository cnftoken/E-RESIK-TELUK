import { count, desc, ilike, or } from 'drizzle-orm';

import { db } from '@/db';
import { kategori } from '@/db/schema';

export interface KategoriRow {
  id: string;
  kode: string;
  nama: string;
  deskripsi: string | null;
  isActive: boolean;
  createdAt: Date;
}

export interface KategoriListParams {
  page?: number;
  pageSize?: number;
  search?: string;
}

export interface KategoriListResult {
  rows: KategoriRow[];
  total: number;
}

export async function listKategori(params: KategoriListParams = {}): Promise<KategoriListResult> {
  const { page = 1, pageSize = 25, search } = params;
  const offset = (page - 1) * pageSize;

  const whereClause = search
    ? or(
        ilike(kategori.nama, `%${search}%`),
        ilike(kategori.kode, `%${search}%`),
        ilike(kategori.deskripsi, `%${search}%`)
      )
    : undefined;

  const [rows, totalResult] = await Promise.all([
    db
      .select({
        id: kategori.id,
        kode: kategori.kode,
        nama: kategori.nama,
        deskripsi: kategori.deskripsi,
        isActive: kategori.isActive,
        createdAt: kategori.createdAt,
      })
      .from(kategori)
      .where(whereClause)
      .orderBy(desc(kategori.createdAt))
      .limit(pageSize)
      .offset(offset),
    db.select({ count: count() }).from(kategori).where(whereClause),
  ]);

  return {
    rows: rows as unknown as KategoriRow[],
    total: totalResult[0]?.count ?? 0,
  };
}

export interface KategoriDropdown {
  id: string;
  nama: string;
}

export async function listKategoriDropdown(): Promise<KategoriDropdown[]> {
  return db
    .select({ id: kategori.id, nama: kategori.nama })
    .from(kategori)
    .orderBy(kategori.nama);
}
