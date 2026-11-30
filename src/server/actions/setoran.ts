'use server';

import { format } from 'date-fns';
import { eq, and, desc, sql, count } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { db } from '@/db';
import { setoran, setoranDetail, pembayaran, nomorUrut, users, tagihan } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { SetoranStatus, TagihanStatus } from '@/lib/domain';
import { withAudit } from '@/server/services/audit';

const createSetoranSchema = z.object({
  periode: z.string().regex(/^\d{4}-\d{2}$/),
  pembayaranIds: z.array(z.string().uuid()).min(1),
  catatan: z.string().max(500).optional().nullable(),
  dicatatPada: z.string().datetime(),
});

export async function createSetoran(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN', 'PETUGAS'].includes(session.user.role)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const periode = formData.get('periode');
  const pembayaranIds = formData.getAll('pembayaranIds') as string[];
  const catatan = formData.get('catatan')?.toString() || null;
  const dicatatPada = formData.get('dicatatPada');

  const parsed = createSetoranSchema.safeParse({ periode, pembayaranIds, catatan, dicatatPada });
  if (!parsed.success) {
    return { error: 'Data tidak valid' };
  }

  const {
    periode: validatedPeriode,
    pembayaranIds: validatedIds,
    catatan: validatedCatatan,
    dicatatPada: validatedDicatatPada,
  } = parsed.data;

  try {
    const pembayaranResult = await db
      .select({
        id: pembayaran.id,
        nominal: pembayaran.nominal,
        tagihanStatus: tagihan.status,
        setoranDetail: {
          id: setoranDetail.id,
        },
      })
      .from(pembayaran)
      .leftJoin(setoranDetail, eq(pembayaran.id, setoranDetail.pembayaranId))
      .leftJoin(tagihan, eq(pembayaran.tagihanId, tagihan.id))
      .where(
        and(
          sql`${pembayaran.id} IN (${validatedIds.map((_, i) => `$${i + 1}`).join(',')})`,
          eq(tagihan.status, TagihanStatus.LUNAS)
        )
      );

    if (pembayaranResult.length !== validatedIds.length) {
      return { error: 'Beberapa pembayaran tidak valid atau belum lunas' };
    }

    for (const p of pembayaranResult) {
      if (p.setoranDetail?.id) {
        return { error: 'Beberapa pembayaran sudah disetor' };
      }
    }

    const totalNominal = pembayaranResult.reduce((sum, p) => sum + p.nominal, 0n);

    const currentPeriode = format(new Date(validatedDicatatPada), 'yyyy-MM');
    const nomorUrutResult = await db
      .select({ lastNumber: nomorUrut.lastNumber })
      .from(nomorUrut)
      .where(and(eq(nomorUrut.prefix, 'STR'), eq(nomorUrut.periode, currentPeriode)))
      .limit(1);

    const nextNomorUrut = nomorUrutResult[0]?.lastNumber ?? 0;
    const nomorSetoran = `STR-${format(new Date(validatedDicatatPada), 'yyyyMM')}-${String(nextNomorUrut + 1).padStart(6, '0')}`;

    const result = await db.transaction(async (tx) => {
      await tx
        .insert(nomorUrut)
        .values({ prefix: 'STR', periode: currentPeriode, lastNumber: nextNomorUrut + 1 })
        .onConflictDoUpdate({
          target: [nomorUrut.prefix, nomorUrut.periode],
          set: { lastNumber: nextNomorUrut + 1 },
        });

      const [newSetoran] = await tx
        .insert(setoran)
        .values({
          nomorSetoran,
          petugasId: session.user.id,
          periode: validatedPeriode,
          totalNominal,
          status: SetoranStatus.MENUNGGU,
          dicatatPada: new Date(validatedDicatatPada),
          catatan: validatedCatatan,
        })
        .returning({ id: setoran.id });

      newSetoranId = newSetoran.id;

      const detailValues = pembayaranResult.map((p) => ({
        setoranId: newSetoran.id,
        pembayaranId: p.id,
        nominal: p.nominal,
      }));

      await tx.insert(setoranDetail).values(detailValues);

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'SETORAN_CREATE',
        entitas: 'setoran',
        entitasId: newSetoran.id,
        dataBaru: {
          nomorSetoran,
          totalNominal: totalNominal.toString(),
          status: SetoranStatus.MENUNGGU,
        },
      });

      return { success: true, setoranId: newSetoran.id, nomorSetoran };
    });

    if ('error' in result) {
      return { error: result.error };
    }

    revalidatePath('/setoran');
    revalidatePath('/pembayaran');

    redirect(`/setoran/${result.setoranId}`);
  } catch {
    return { error: 'Gagal membuat setoran' };
  }
}

export async function verifySetoran(id: string, _formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN'].includes(session.user.role)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const current = await db.select().from(setoran).where(eq(setoran.id, id)).limit(1);
  if (current.length === 0) {
    return { error: 'Setoran tidak ditemukan' };
  }

  if (current[0].status !== SetoranStatus.MENUNGGU) {
    return { error: 'Setoran sudah diverifikasi atau ditolak' };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(setoran)
        .set({
          status: SetoranStatus.DITERIMA,
          diverifikasiOleh: session.user.id,
          diverifikasiPada: new Date(),
        })
        .where(eq(setoran.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'SETORAN_VERIFY',
        entitas: 'setoran',
        entitasId: id,
        dataLama: { status: current[0].status },
        dataBaru: { status: SetoranStatus.DITERIMA },
      });
    });

    revalidatePath('/setoran');
    revalidatePath(`/setoran/${id}`);

    return { success: true };
  } catch {
    return { error: 'Gagal memverifikasi setoran' };
  }
}

export async function rejectSetoran(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN'].includes(session.user.role)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const alasan = formData.get('alasan');
  if (!alasan || typeof alasan !== 'string' || alasan.trim().length === 0) {
    return { error: 'Alasan penolakan wajib diisi' };
  }

  const current = await db.select().from(setoran).where(eq(setoran.id, id)).limit(1);
  if (current.length === 0) {
    return { error: 'Setoran tidak ditemukan' };
  }

  if (current[0].status !== SetoranStatus.MENUNGGU) {
    return { error: 'Setoran sudah diverifikasi atau ditolak' };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(setoran)
        .set({
          status: SetoranStatus.DITOLAK,
          diverifikasiOleh: session.user.id,
          diverifikasiPada: new Date(),
          catatan: alasan,
        })
        .where(eq(setoran.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'SETORAN_REJECT',
        entitas: 'setoran',
        entitasId: id,
        dataLama: { status: current[0].status },
        dataBaru: { status: SetoranStatus.DITOLAK, catatan: alasan },
      });
    });

    revalidatePath('/setoran');
    revalidatePath(`/setoran/${id}`);

    return { success: true };
  } catch {
    return { error: 'Gagal menolak setoran' };
  }
}

export async function getSetoranList(searchParams: {
  page?: number;
  search?: string;
  status?: string;
  periode?: string;
}) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN', 'PETUGAS'].includes(session.user.role)) {
    return { data: [], total: 0 };
  }

  const PAGE_SIZE = 25;
  const { page = 1, search = '', status = '', periode = '' } = searchParams;
  const offset = (page - 1) * PAGE_SIZE;

  const conditions = [];
  if (search) {
    conditions.push(
      sql`${setoran.nomorSetoran} ILIKE ${'%' + search + '%'} OR ${users.name} ILIKE ${'%' + search + '%'}`
    );
  }
  if (status) {
    conditions.push(eq(setoran.status, status as SetoranStatus));
  }
  if (periode) {
    conditions.push(eq(setoran.periode, periode));
  }
  if (session.user.role === 'PETUGAS') {
    conditions.push(eq(setoran.petugasId, session.user.id));
  }

  const whereClause =
    conditions.length > 0
      ? conditions.reduce((acc, c) => (acc ? sql`${acc} AND ${c}` : c))
      : undefined;

  const [setoranResult, totalResult] = await Promise.all([
    db
      .select({
        id: setoran.id,
        nomorSetoran: setoran.nomorSetoran,
        periode: setoran.periode,
        totalNominal: setoran.totalNominal,
        status: setoran.status,
        dicatatPada: setoran.dicatatPada,
        diverifikasiPada: setoran.diverifikasiPada,
        petugasNama: users.name,
      })
      .from(setoran)
      .leftJoin(users, eq(setoran.petugasId, users.id))
      .where(whereClause)
      .orderBy(desc(setoran.dicatatPada))
      .limit(PAGE_SIZE)
      .offset(offset),
    db.select({ count: count() }).from(setoran).where(whereClause),
  ]);

  return {
    data: setoranResult,
    total: totalResult[0]?.count ?? 0,
  };
}

export async function getSetoranDetail(id: string) {
  const session = await getServerSession();
  if (!session?.user) {
    return null;
  }

  const setoranResult = await db
    .select({
      id: setoran.id,
      nomorSetoran: setoran.nomorSetoran,
      periode: setoran.periode,
      totalNominal: setoran.totalNominal,
      status: setoran.status,
      dicatatPada: setoran.dicatatPada,
      diverifikasiPada: setoran.diverifikasiPada,
      catatan: setoran.catatan,
      petugasId: setoran.petugasId,
      petugasNama: users.name,
      diverifikasiOleh: setoran.diverifikasiOleh,
    })
    .from(setoran)
    .leftJoin(users, eq(setoran.petugasId, users.id))
    .where(eq(setoran.id, id))
    .limit(1);

  if (setoranResult.length === 0) {
    return null;
  }

  const s = setoranResult[0];

  if (session.user.role === 'PETUGAS' && s.petugasId !== session.user.id) {
    return null;
  }

  const detailResult = await db
    .select({
      id: setoranDetail.id,
      pembayaranId: setoranDetail.pembayaranId,
      nominal: setoranDetail.nominal,
      pembayaranNomor: pembayaran.nomorPembayaran,
      pembayaranNominal: pembayaran.nominal,
      pembayaranMetode: pembayaran.metode,
      pembayaranDicatatPada: pembayaran.dicatatPada,
      pelangganNama: pelanggan.nama,
      pelangganKode: pelanggan.nomorPelanggan,
    })
    .from(setoranDetail)
    .leftJoin(pembayaran, eq(setoranDetail.pembayaranId, pembayaran.id))
    .leftJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
    .where(eq(setoranDetail.setoranId, id))
    .orderBy(pembayaran.dicatatPada);

  return { ...s, details: detailResult };
}
