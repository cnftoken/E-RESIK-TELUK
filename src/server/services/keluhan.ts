import { and, count, desc, eq, ilike, inArray, sql } from 'drizzle-orm';

import { db } from '@/db';
import { keluhan, nomorUrut, pelanggan } from '@/db/schema';
import { KeluhanKategori, KeluhanStatus } from '@/lib/domain';
import { formatWIB } from '@/lib/wib';
import { withAudit } from '@/server/services/audit';

export interface CreateKeluhanInput {
  pelangganId: string;
  judul: string;
  deskripsi: string;
  kategori: KeluhanKategori;
}

export interface ProcessKeluhanInput {
  status: KeluhanStatus;
  ditanganiOleh: string;
  catatanPenanganan?: string | null;
}

export interface KeluhanRow {
  id: string;
  nomorTiket: string;
  pelangganId: string;
  judul: string;
  deskripsi: string;
  kategori: string;
  status: string;
  ditanganiOleh: string | null;
  catatanPenanganan: string | null;
  createdAt: Date;
}

function nomorTiket(periode: string, urut: number): string {
  return `KLH-${periode}-${String(urut).padStart(6, '0')}`;
}

export async function createKeluhan(
  input: CreateKeluhanInput,
  actorId: string,
  wilayahId?: string
): Promise<{ id: string; nomorTiket: string }> {
  const periode = formatWIB(new Date(), 'yyyy');

  return db.transaction(async (tx) => {
    if (wilayahId) {
      const [customer] = await tx
        .select({ id: pelanggan.id })
        .from(pelanggan)
        .where(and(eq(pelanggan.id, input.pelangganId), eq(pelanggan.wilayahId, wilayahId)))
        .limit(1);
      if (!customer) throw new Error('Pelanggan berada di luar cakupan tugas.');
    }
    const urutRows = await tx
      .insert(nomorUrut)
      .values({ prefix: 'KLH', periode, lastNumber: 1 })
      .onConflictDoUpdate({
        target: [nomorUrut.prefix, nomorUrut.periode],
        set: { lastNumber: sql`${nomorUrut.lastNumber} + 1` },
      })
      .returning({ lastNumber: nomorUrut.lastNumber });

    const tiket = nomorTiket(periode, urutRows[0].lastNumber);

    const result = await tx
      .insert(keluhan)
      .values({
        nomorTiket: tiket,
        pelangganId: input.pelangganId,
        judul: input.judul,
        deskripsi: input.deskripsi,
        kategori: input.kategori,
        status: KeluhanStatus.BARU,
      })
      .returning({ id: keluhan.id });

    const newId = result[0].id;

    await withAudit(tx, {
      userId: actorId,
      aksi: 'KELUAHAN_CREATE',
      entitas: 'keluhan',
      entitasId: newId,
      dataBaru: {
        nomorTiket: tiket,
        pelangganId: input.pelangganId,
        kategori: input.kategori,
        status: KeluhanStatus.BARU,
      },
    });

    return { id: newId, nomorTiket: tiket };
  });
}

export async function listKeluhanAdmin({
  page,
  pageSize,
  search,
  status,
  wilayahId,
  kategori,
  kategoriFilter,
}: {
  page: number;
  pageSize: number;
  search?: string;
  status?: KeluhanStatus;
  wilayahId?: string;
  kategori: readonly KeluhanKategori[];
  kategoriFilter?: KeluhanKategori;
}): Promise<{ rows: KeluhanRow[]; total: number }> {
  const offset = (page - 1) * pageSize;
  const clauses = [];
  if (search) clauses.push(ilike(keluhan.judul, `%${search}%`));
  if (status) clauses.push(eq(keluhan.status, status));
  if (kategori.length === 0) return { rows: [], total: 0 };
  clauses.push(inArray(keluhan.kategori, [...kategori]));
  if (kategoriFilter) clauses.push(eq(keluhan.kategori, kategoriFilter));
  if (wilayahId) {
    clauses.push(
      inArray(
        keluhan.pelangganId,
        db.select({ id: pelanggan.id }).from(pelanggan).where(eq(pelanggan.wilayahId, wilayahId))
      )
    );
  }
  const where = clauses.length > 0 ? and(...clauses) : undefined;

  const [rows, totalRows] = await Promise.all([
    db
      .select()
      .from(keluhan)
      .where(where)
      .orderBy(desc(keluhan.createdAt))
      .limit(pageSize)
      .offset(offset),
    db.select({ value: count() }).from(keluhan).where(where),
  ]);

  return { rows, total: totalRows[0]?.value ?? 0 };
}

export async function getKeluhan(
  id: string,
  wilayahId: string | undefined,
  kategori: readonly KeluhanKategori[]
): Promise<KeluhanRow | null> {
  if (kategori.length === 0) return null;
  const rows = await db
    .select()
    .from(keluhan)
    .where(
      and(
        eq(keluhan.id, id),
        inArray(keluhan.kategori, [...kategori]),
        wilayahId
          ? inArray(
              keluhan.pelangganId,
              db
                .select({ id: pelanggan.id })
                .from(pelanggan)
                .where(eq(pelanggan.wilayahId, wilayahId))
            )
          : undefined
      )
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function forwardKeluhan(
  id: string,
  kategoriBaru: KeluhanKategori,
  actorId: string,
  wilayahId: string | undefined,
  kategoriDiizinkan: readonly KeluhanKategori[]
): Promise<void> {
  if (kategoriDiizinkan.length === 0) {
    throw new Error('KATEGORI_ASAL_TIDAK_DIIZINKAN');
  }

  await db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(keluhan)
      .where(
        and(
          eq(keluhan.id, id),
          inArray(keluhan.kategori, [...kategoriDiizinkan]),
          inArray(keluhan.status, [KeluhanStatus.BARU, KeluhanStatus.DIPROSES]),
          wilayahId
            ? inArray(
                keluhan.pelangganId,
                tx
                  .select({ id: pelanggan.id })
                  .from(pelanggan)
                  .where(eq(pelanggan.wilayahId, wilayahId))
              )
            : undefined
        )
      )
      .limit(1)
      .for('update');
    if (!current) throw new Error('KELUAHAN_TIDAK_DITEMUKAN');
    if (current.kategori === kategoriBaru) throw new Error('KATEGORI_TUJUAN_TIDAK_VALID');

    await tx
      .update(keluhan)
      .set({
        kategori: kategoriBaru,
        status: KeluhanStatus.BARU,
        ditanganiOleh: null,
        ditanganiPada: null,
        selesaiPada: null,
        updatedAt: new Date(),
      })
      .where(eq(keluhan.id, id));

    await withAudit(tx, {
      userId: actorId,
      aksi: 'KELUAHAN_FORWARD',
      entitas: 'keluhan',
      entitasId: id,
      dataLama: {
        kategori: current.kategori,
        status: current.status,
        ditanganiOleh: current.ditanganiOleh,
      },
      dataBaru: {
        kategori: kategoriBaru,
        status: KeluhanStatus.BARU,
        diteruskanOleh: actorId,
      },
    });
  });
}

export async function listKeluhanByPelanggan(pelangganId: string): Promise<KeluhanRow[]> {
  return db
    .select()
    .from(keluhan)
    .where(eq(keluhan.pelangganId, pelangganId))
    .orderBy(desc(keluhan.createdAt));
}

export async function processKeluhan(
  id: string,
  input: ProcessKeluhanInput,
  actorId: string,
  wilayahId: string | undefined,
  kategori: readonly KeluhanKategori[]
): Promise<void> {
  const now = new Date();
  await db.transaction(async (tx) => {
    const current = await tx
      .select()
      .from(keluhan)
      .where(
        and(
          eq(keluhan.id, id),
          inArray(keluhan.kategori, [...kategori]),
          wilayahId
            ? inArray(
                keluhan.pelangganId,
                tx
                  .select({ id: pelanggan.id })
                  .from(pelanggan)
                  .where(eq(pelanggan.wilayahId, wilayahId))
              )
            : undefined
        )
      )
      .limit(1)
      .for('update');
    if (current.length === 0) {
      throw new Error('KELUAHAN_TIDAK_DITEMUKAN');
    }

    const allowedTransitions: Record<KeluhanStatus, KeluhanStatus[]> = {
      [KeluhanStatus.BARU]: [KeluhanStatus.DIPROSES, KeluhanStatus.DITOLAK],
      [KeluhanStatus.DIPROSES]: [
        KeluhanStatus.DIPROSES,
        KeluhanStatus.SELESAI,
        KeluhanStatus.DITOLAK,
      ],
      [KeluhanStatus.SELESAI]: [],
      [KeluhanStatus.DITOLAK]: [],
    };
    const currentStatus = current[0].status as KeluhanStatus;
    if (!allowedTransitions[currentStatus]?.includes(input.status)) {
      throw new Error('TRANSISI_STATUS_KELUHAN_TIDAK_VALID');
    }
    if (
      (input.status === KeluhanStatus.SELESAI || input.status === KeluhanStatus.DITOLAK) &&
      !input.catatanPenanganan?.trim()
    ) {
      throw new Error('CATATAN_PENYELESAIAN_WAJIB');
    }

    await tx
      .update(keluhan)
      .set({
        status: input.status,
        ditanganiOleh: input.ditanganiOleh,
        ditanganiPada: current[0].ditanganiPada ?? now,
        selesaiPada:
          input.status === KeluhanStatus.SELESAI || input.status === KeluhanStatus.DITOLAK
            ? now
            : null,
        catatanPenanganan: input.catatanPenanganan ?? current[0].catatanPenanganan,
        updatedAt: now,
      })
      .where(eq(keluhan.id, id));

    await withAudit(tx, {
      userId: actorId,
      aksi: 'KELUAHAN_PROCESS',
      entitas: 'keluhan',
      entitasId: id,
      dataLama: { status: current[0].status, kategori: current[0].kategori },
      dataBaru: {
        status: input.status,
        kategori: current[0].kategori,
        ditanganiOleh: input.ditanganiOleh,
      },
    });
  });
}
