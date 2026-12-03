import { and, count, desc, eq, gt, ilike, inArray, isNull, lte, or } from 'drizzle-orm';

import { db } from '@/db';
import { pengumuman } from '@/db/schema';
import { PengumumanJenis } from '@/lib/domain';

export interface CreatePengumumanInput {
  judul: string;
  konten: string;
  jenis: PengumumanJenis;
  prioritas?: number;
  targetWilayahId?: string | null;
  targetKategoriId?: string | null;
  expiredAt?: Date | null;
}

export interface PengumumanRow {
  id: string;
  judul: string;
  konten: string;
  jenis: string;
  prioritas: number;
  targetWilayahId: string | null;
  targetKategoriId: string | null;
  archived: boolean;
  isPublished: boolean;
  publishedAt: Date | null;
  expiredAt: Date | null;
  createdAt: Date;
}

export async function getPengumuman(id: string): Promise<PengumumanRow | null> {
  const rows = await db.select().from(pengumuman).where(eq(pengumuman.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function listPortalPengumuman(
  now: Date = new Date(),
  wilayahId?: string,
  kategoriId?: string
): Promise<PengumumanRow[]> {
  const conditions = [
    eq(pengumuman.isPublished, true),
    eq(pengumuman.archived, false),
    lte(pengumuman.publishedAt, now),
    or(isNull(pengumuman.expiredAt), gt(pengumuman.expiredAt, now)),
    wilayahId
      ? or(isNull(pengumuman.targetWilayahId), eq(pengumuman.targetWilayahId, wilayahId))
      : isNull(pengumuman.targetWilayahId),
    kategoriId
      ? or(isNull(pengumuman.targetKategoriId), eq(pengumuman.targetKategoriId, kategoriId))
      : isNull(pengumuman.targetKategoriId),
  ];

  return db
    .select()
    .from(pengumuman)
    .where(and(...conditions))
    .orderBy(desc(pengumuman.prioritas), desc(pengumuman.publishedAt));
}

export async function listPengumumanAdmin({
  page,
  pageSize,
  search,
  allowedJenis,
}: {
  page: number;
  pageSize: number;
  search?: string;
  allowedJenis: readonly PengumumanJenis[];
}): Promise<{ rows: PengumumanRow[]; total: number }> {
  if (allowedJenis.length === 0) return { rows: [], total: 0 };
  const offset = (page - 1) * pageSize;
  const where = and(
    inArray(pengumuman.jenis, [...allowedJenis]),
    search ? ilike(pengumuman.judul, `%${search}%`) : undefined
  );

  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(pengumuman)
      .where(where)
      .orderBy(desc(pengumuman.createdAt))
      .limit(pageSize)
      .offset(offset),
    db.select({ value: count() }).from(pengumuman).where(where),
  ]);

  return { rows, total: totalRows[0]?.value ?? 0 };
}

export async function createPengumuman(input: CreatePengumumanInput): Promise<string> {
  const result = await db
    .insert(pengumuman)
    .values({
      judul: input.judul,
      konten: input.konten,
      jenis: input.jenis,
      prioritas: input.prioritas ?? 0,
      targetWilayahId: input.targetWilayahId ?? null,
      targetKategoriId: input.targetKategoriId ?? null,
      publishedAt: null,
      expiredAt: input.expiredAt ?? null,
    })
    .returning({ id: pengumuman.id });

  return result[0].id;
}

export async function publishPengumuman(id: string, now: Date = new Date()): Promise<void> {
  await db
    .update(pengumuman)
    .set({ isPublished: true, publishedAt: now, updatedAt: now })
    .where(eq(pengumuman.id, id));
}

export async function archivePengumuman(id: string, now: Date = new Date()): Promise<void> {
  await db.update(pengumuman).set({ archived: true, updatedAt: now }).where(eq(pengumuman.id, id));
}
