import { and, count, eq, ilike, isNull, or } from 'drizzle-orm';

import { db } from '@/db';
import { wilayah } from '@/db/schema';
import { UserRole, Permission, hasPermission } from '@/lib/domain';
import { withAudit } from '@/server/services/audit';

export interface WilayahInput {
  kode: string;
  nama: string;
  parentId: string | null;
  level: number;
  isActive: boolean;
}

export interface WilayahRow {
  id: string;
  kode: string;
  nama: string;
  level: number;
  parentId: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface WilayahListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  level?: number;
  isActive?: boolean;
  parentId?: string | null;
}

export function canManageWilayah(role: string): boolean {
  return hasPermission(role as UserRole, Permission.WILAYAH_KELOLA);
}

export async function listWilayah(params: WilayahListParams = {}): Promise<{
  rows: WilayahRow[];
  total: number;
}> {
  const { page = 1, pageSize = 25, search, level, isActive, parentId } = params;
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (search) {
    conditions.push(or(ilike(wilayah.kode, `%${search}%`), ilike(wilayah.nama, `%${search}%`)));
  }
  if (level !== undefined) {
    conditions.push(eq(wilayah.level, level));
  }
  if (isActive !== undefined) {
    conditions.push(eq(wilayah.isActive, isActive));
  }
  if (parentId !== undefined) {
    conditions.push(parentId === null ? isNull(wilayah.parentId) : eq(wilayah.parentId, parentId));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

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
        updatedAt: wilayah.updatedAt,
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

export async function getWilayahById(id: string): Promise<WilayahRow | null> {
  const [row] = await db
    .select({
      id: wilayah.id,
      kode: wilayah.kode,
      nama: wilayah.nama,
      level: wilayah.level,
      parentId: wilayah.parentId,
      isActive: wilayah.isActive,
      createdAt: wilayah.createdAt,
      updatedAt: wilayah.updatedAt,
    })
    .from(wilayah)
    .where(eq(wilayah.id, id))
    .limit(1);

  if (!row) return null;
  return row as unknown as WilayahRow;
}

export async function getWilayahByKode(kode: string): Promise<WilayahRow | null> {
  const [row] = await db
    .select({
      id: wilayah.id,
      kode: wilayah.kode,
      nama: wilayah.nama,
      level: wilayah.level,
      parentId: wilayah.parentId,
      isActive: wilayah.isActive,
      createdAt: wilayah.createdAt,
      updatedAt: wilayah.updatedAt,
    })
    .from(wilayah)
    .where(eq(wilayah.kode, kode))
    .limit(1);

  if (!row) return null;
  return row as unknown as WilayahRow;
}

export async function createWilayah(input: WilayahInput, actorId: string): Promise<WilayahRow> {
  if (!input.parentId && input.level !== 1) {
    throw new Error('Wilayah tanpa induk harus berada pada tingkat RW');
  }

  if (input.parentId) {
    const parent = await getWilayahById(input.parentId);
    if (!parent) {
      throw new Error('Wilayah induk tidak ditemukan');
    }
    if (!parent.isActive) {
      throw new Error('Wilayah induk tidak aktif');
    }
    if (parent.level >= 3 || input.level !== parent.level + 1) {
      throw new Error('Tingkat wilayah harus satu tingkat di bawah wilayah induk');
    }
  }

  const existing = await getWilayahByKode(input.kode);
  if (existing) {
    throw new Error('Kode wilayah sudah digunakan');
  }

  const row = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(wilayah)
      .values({
        kode: input.kode,
        nama: input.nama,
        parentId: input.parentId,
        level: input.level,
        isActive: input.isActive,
      })
      .returning();

    await withAudit(tx, {
      userId: actorId,
      aksi: 'WILAYAH_CREATE',
      entitas: 'wilayah',
      entitasId: inserted.id,
      dataBaru: {
        kode: input.kode,
        nama: input.nama,
        level: input.level,
        parentId: input.parentId,
      },
    });

    return inserted;
  });

  return row as unknown as WilayahRow;
}

export async function updateWilayah(
  id: string,
  input: Partial<WilayahInput>,
  actorId: string
): Promise<WilayahRow> {
  const current = await getWilayahById(id);
  if (!current) {
    throw new Error('Wilayah tidak ditemukan');
  }

  if (input.kode && input.kode !== current.kode) {
    const existing = await getWilayahByKode(input.kode);
    if (existing) {
      throw new Error('Kode wilayah sudah digunakan');
    }
  }

  if (input.parentId !== undefined) {
    const nextParentId = input.parentId;
    if (nextParentId === null) {
      if (input.level !== undefined && input.level !== 1) {
        throw new Error('Wilayah tanpa induk harus berada pada tingkat RW');
      }
    } else {
      let ancestor = await getWilayahById(nextParentId);
      if (!ancestor) throw new Error('Wilayah induk tidak ditemukan');
      if (!ancestor.isActive && nextParentId !== current.parentId)
        throw new Error('Wilayah induk tidak aktif');
      if (ancestor.level >= 3) throw new Error('Wilayah tingkat Blok tidak dapat memiliki anak');
      if (input.level !== undefined && input.level !== ancestor.level + 1) {
        throw new Error('Tingkat wilayah harus satu tingkat di bawah wilayah induk');
      }

      const visited = new Set<string>();
      while (ancestor) {
        if (ancestor.id === id) {
          throw new Error('Perubahan induk akan membentuk siklus hierarki wilayah');
        }
        if (visited.has(ancestor.id)) {
          throw new Error('Hierarki wilayah saat ini tidak valid');
        }
        visited.add(ancestor.id);
        ancestor = ancestor.parentId ? await getWilayahById(ancestor.parentId) : null;
      }
    }

    if (nextParentId !== current.parentId) {
      const [child] = await db
        .select({ id: wilayah.id })
        .from(wilayah)
        .where(eq(wilayah.parentId, id))
        .limit(1);
      if (child)
        throw new Error('Induk wilayah tidak dapat dipindahkan selama masih memiliki wilayah anak');
    }
  }

  if (input.isActive === false && current.isActive) {
    const [activeChild] = await db
      .select({ id: wilayah.id })
      .from(wilayah)
      .where(and(eq(wilayah.parentId, id), eq(wilayah.isActive, true)))
      .limit(1);
    if (activeChild)
      throw new Error('Nonaktifkan wilayah anak terlebih dahulu sebelum menonaktifkan induknya');
  }

  const row = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(wilayah)
      .set({
        ...(input.kode !== undefined && { kode: input.kode }),
        ...(input.nama !== undefined && { nama: input.nama }),
        ...(input.parentId !== undefined && { parentId: input.parentId }),
        ...(input.level !== undefined && { level: input.level }),
        ...(input.isActive !== undefined && { isActive: input.isActive }),
        updatedAt: new Date(),
      })
      .where(eq(wilayah.id, id))
      .returning();

    await withAudit(tx, {
      userId: actorId,
      aksi: 'WILAYAH_UPDATE',
      entitas: 'wilayah',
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

  return row as unknown as WilayahRow;
}

export async function deleteWilayah(id: string, actorId: string): Promise<void> {
  const current = await getWilayahById(id);
  if (!current) {
    throw new Error('Wilayah tidak ditemukan');
  }

  const children = await db
    .select({ id: wilayah.id })
    .from(wilayah)
    .where(eq(wilayah.parentId, id))
    .limit(1);
  if (children.length > 0) {
    throw new Error('Wilayah tidak dapat dihapus karena masih memiliki wilayah anak');
  }

  await db.transaction(async (tx) => {
    await tx.delete(wilayah).where(eq(wilayah.id, id));

    await withAudit(tx, {
      userId: actorId,
      aksi: 'WILAYAH_DELETE',
      entitas: 'wilayah',
      entitasId: id,
      dataLama: { kode: current.kode, nama: current.nama },
    });
  });
}
