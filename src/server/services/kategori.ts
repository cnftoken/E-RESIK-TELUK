import { and, count, desc, eq, ilike, or } from 'drizzle-orm';

import { db } from '@/db';
import { kategori } from '@/db/schema';
import { UserRole, Permission, hasPermission } from '@/lib/domain';
import { withAudit } from '@/server/services/audit';

export interface KategoriInput {
  kode: string;
  nama: string;
  deskripsi: string | null;
  isActive: boolean;
}

export interface KategoriRow {
  id: string;
  kode: string;
  nama: string;
  deskripsi: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface KategoriListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  isActive?: boolean;
}

export function canManageKategori(role: string): boolean {
  return hasPermission(role as UserRole, Permission.WILAYAH_KELOLA);
}

export async function listKategori(params: KategoriListParams = {}): Promise<{
  rows: KategoriRow[];
  total: number;
}> {
  const { page = 1, pageSize = 25, search, isActive } = params;
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (search) {
    conditions.push(
      or(
        ilike(kategori.kode, `%${search}%`),
        ilike(kategori.nama, `%${search}%`),
        ilike(kategori.deskripsi ?? '', `%${search}%`)
      )
    );
  }
  if (isActive !== undefined) {
    conditions.push(eq(kategori.isActive, isActive));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, totalResult] = await Promise.all([
    db
      .select({
        id: kategori.id,
        kode: kategori.kode,
        nama: kategori.nama,
        deskripsi: kategori.deskripsi,
        isActive: kategori.isActive,
        createdAt: kategori.createdAt,
        updatedAt: kategori.updatedAt,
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

export async function getKategoriById(id: string): Promise<KategoriRow | null> {
  const [row] = await db
    .select({
      id: kategori.id,
      kode: kategori.kode,
      nama: kategori.nama,
      deskripsi: kategori.deskripsi,
      isActive: kategori.isActive,
      createdAt: kategori.createdAt,
      updatedAt: kategori.updatedAt,
    })
    .from(kategori)
    .where(eq(kategori.id, id))
    .limit(1);

  if (!row) return null;
  return row as unknown as KategoriRow;
}

export async function getKategoriByKode(kode: string): Promise<KategoriRow | null> {
  const [row] = await db
    .select({
      id: kategori.id,
      kode: kategori.kode,
      nama: kategori.nama,
      deskripsi: kategori.deskripsi,
      isActive: kategori.isActive,
      createdAt: kategori.createdAt,
      updatedAt: kategori.updatedAt,
    })
    .from(kategori)
    .where(eq(kategori.kode, kode))
    .limit(1);

  if (!row) return null;
  return row as unknown as KategoriRow;
}

export async function createKategori(
  input: KategoriInput,
  actorId: string
): Promise<KategoriRow> {
  const existing = await getKategoriByKode(input.kode);
  if (existing) {
    throw new Error('Kode kategori sudah digunakan');
  }

  const row = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(kategori)
      .values({
        kode: input.kode,
        nama: input.nama,
        deskripsi: input.deskripsi,
        isActive: input.isActive,
      })
      .returning();

    await withAudit(tx, {
      userId: actorId,
      aksi: 'KATEGORI_CREATE',
      entitas: 'kategori',
      entitasId: inserted.id,
      dataBaru: {
        kode: input.kode,
        nama: input.nama,
        deskripsi: input.deskripsi,
        isActive: input.isActive,
      },
    });

    return inserted;
  });

  return row as unknown as KategoriRow;
}

export async function updateKategori(
  id: string,
  input: Partial<KategoriInput>,
  actorId: string
): Promise<KategoriRow> {
  const current = await getKategoriById(id);
  if (!current) {
    throw new Error('Kategori tidak ditemukan');
  }

  if (input.kode && input.kode !== current.kode) {
    const existing = await getKategoriByKode(input.kode);
    if (existing) {
      throw new Error('Kode kategori sudah digunakan');
    }
  }

  const row = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(kategori)
      .set({
        ...(input.kode !== undefined && { kode: input.kode }),
        ...(input.nama !== undefined && { nama: input.nama }),
        ...(input.deskripsi !== undefined && { deskripsi: input.deskripsi }),
        ...(input.isActive !== undefined && { isActive: input.isActive }),
        updatedAt: new Date(),
      })
      .where(eq(kategori.id, id))
      .returning();

    await withAudit(tx, {
      userId: actorId,
      aksi: 'KATEGORI_UPDATE',
      entitas: 'kategori',
      entitasId: id,
      dataLama: { kode: current.kode, nama: current.nama, isActive: current.isActive },
      dataBaru: {
        kode: input.kode ?? current.kode,
        nama: input.nama ?? current.nama,
        isActive: input.isActive ?? current.isActive,
      },
    });

    return updated;
  });

  return row as unknown as KategoriRow;
}

export async function deleteKategori(id: string, actorId: string): Promise<void> {
  const current = await getKategoriById(id);
  if (!current) {
    throw new Error('Kategori tidak ditemukan');
  }

  await db.transaction(async (tx) => {
    await tx.delete(kategori).where(eq(kategori.id, id));

    await withAudit(tx, {
      userId: actorId,
      aksi: 'KATEGORI_DELETE',
      entitas: 'kategori',
      entitasId: id,
      dataLama: { kode: current.kode, nama: current.nama },
    });
  });
}
