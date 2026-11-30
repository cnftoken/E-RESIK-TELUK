'use server';

import { and, count, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/db';
import { setoran, setoranDetail, pembayaran, nomorUrut, users, pelanggan } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { PembayaranMetode, SetoranStatus } from '@/lib/domain';
import { formatWIB } from '@/lib/wib';
import { withAudit } from '@/server/services/audit';

const createSetoranSchema = z.object({
  periode: z.string().regex(/^\\d{4}-\\d{2}$/),
  pembayaranIds: z
    .array(z.string().uuid())
    .min(1)
    .refine((ids) => new Set(ids).size === ids.length, 'Pembayaran tidak boleh duplikat'),
  catatan: z.string().max(500).optional().nullable(),
  dicatatPada: z.string().datetime(),
});

function canAccessSetoran(role: string): boolean {
  return ['SUPER_ADMIN', 'ADMIN', 'PETUGAS'].includes(role);
}

function canVerifySetoran(role: string): boolean {
  return ['SUPER_ADMIN', 'ADMIN'].includes(role);
}

export async function createSetoran(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !canAccessSetoran(session.user.role)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = createSetoranSchema.safeParse({
    periode: formData.get('periode'),
    pembayaranIds: formData.getAll('pembayaranIds'),
    catatan: formData.get('catatan')?.toString() || null,
    dicatatPada: formData.get('dicatatPada'),
  });
  if (!parsed.success) {
    return { error: 'Data setoran tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  const { periode, pembayaranIds, catatan, dicatatPada } = parsed.data;
  const recordedAt = new Date(dicatatPada);
  const nomorPeriode = formatWIB(recordedAt, 'yyyy-MM');
  const nomorBulan = formatWIB(recordedAt, 'yyyyMM');

  try {
    const result = await db.transaction(async (tx) => {
      const paymentRows = await tx
        .select({
          id: pembayaran.id,
          nominal: pembayaran.nominal,
        })
        .from(pembayaran)
        .where(
          and(
            inArray(pembayaran.id, pembayaranIds),
            eq(pembayaran.dicatatOleh, session.user.id),
            eq(pembayaran.metode, PembayaranMetode.TUNAI),
            isNull(pembayaran.dibatalkanPada)
          )
        )
        .for('update');

      if (paymentRows.length !== pembayaranIds.length) {
        return { error: 'Pembayaran harus berupa pembayaran tunai aktif yang dicatat oleh akun Anda' };
      }

      const assignedPayments = await tx
        .select({ pembayaranId: setoranDetail.pembayaranId })
        .from(setoranDetail)
        .where(inArray(setoranDetail.pembayaranId, pembayaranIds));

      if (assignedPayments.length > 0) {
        return { error: 'Sebagian pembayaran sudah dimasukkan ke setoran lain' };
      }

      const totalNominal = paymentRows.reduce((sum, payment) => sum + payment.nominal, 0n);

      const [sequence] = await tx
        .insert(nomorUrut)
        .values({ prefix: 'STR', periode: nomorPeriode, lastNumber: 1 })
        .onConflictDoUpdate({
          target: [nomorUrut.prefix, nomorUrut.periode],
          set: { lastNumber: sql`${nomorUrut.lastNumber} + 1` },
        })
        .returning({ lastNumber: nomorUrut.lastNumber });

      if (!sequence) {
        throw new Error('Nomor setoran tidak dapat dibuat');
      }

      const nomorSetoran = `STR-${nomorBulan}-${String(sequence.lastNumber).padStart(6, '0')}`;
      const [newSetoran] = await tx
        .insert(setoran)
        .values({
          nomorSetoran,
          petugasId: session.user.id,
          periode,
          totalNominal,
          status: SetoranStatus.MENUNGGU,
          disetorPada: recordedAt,
          catatan,
        })
        .returning({ id: setoran.id });

      if (!newSetoran) {
        throw new Error('Setoran tidak berhasil disimpan');
      }

      await tx.insert(setoranDetail).values(
        paymentRows.map((payment) => ({
          setoranId: newSetoran.id,
          pembayaranId: payment.id,
          nominal: payment.nominal,
        }))
      );

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'SETORAN_CREATE',
        entitas: 'setoran',
        entitasId: newSetoran.id,
        dataBaru: {
          nomorSetoran,
          totalNominal: totalNominal.toString(),
          pembayaranIds,
          status: SetoranStatus.MENUNGGU,
        },
      });

      return { success: true, setoranId: newSetoran.id, nomorSetoran };
    });

    if ('error' in result) {
      return result;
    }

    revalidatePath('/setoran');
    revalidatePath('/pembayaran');
    return result;
  } catch {
    return { error: 'Gagal membuat setoran. Periksa kembali pembayaran yang dipilih.' };
  }
}

export async function verifySetoran(id: string, _formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !canVerifySetoran(session.user.role)) {
    return { error: 'Tidak berhak mengakses' };
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [current] = await tx.select().from(setoran).where(eq(setoran.id, id)).for('update');
      if (!current) {
        return { error: 'Setoran tidak ditemukan' };
      }
      if (current.status !== SetoranStatus.MENUNGGU) {
        return { error: 'Setoran sudah diverifikasi atau ditolak' };
      }

      await tx
        .update(setoran)
        .set({
          status: SetoranStatus.DITERIMA,
          diverifikasiOleh: session.user.id,
          diverifikasiPada: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(setoran.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'SETORAN_VERIFY',
        entitas: 'setoran',
        entitasId: id,
        dataLama: { status: current.status },
        dataBaru: { status: SetoranStatus.DITERIMA },
      });

      return { success: true };
    });

    if ('error' in result) {
      return result;
    }

    revalidatePath('/setoran');
    revalidatePath(`/setoran/${id}`);
    return result;
  } catch {
    return { error: 'Gagal memverifikasi setoran' };
  }
}

export async function rejectSetoran(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !canVerifySetoran(session.user.role)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const alasan = formData.get('alasan');
  if (typeof alasan !== 'string' || alasan.trim().length === 0) {
    return { error: 'Alasan penolakan wajib diisi' };
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [current] = await tx.select().from(setoran).where(eq(setoran.id, id)).for('update');
      if (!current) {
        return { error: 'Setoran tidak ditemukan' };
      }
      if (current.status !== SetoranStatus.MENUNGGU) {
        return { error: 'Setoran sudah diverifikasi atau ditolak' };
      }

      await tx
        .update(setoran)
        .set({
          status: SetoranStatus.DITOLAK,
          diverifikasiOleh: session.user.id,
          diverifikasiPada: new Date(),
          catatan: alasan.trim(),
          updatedAt: new Date(),
        })
        .where(eq(setoran.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'SETORAN_REJECT',
        entitas: 'setoran',
        entitasId: id,
        dataLama: { status: current.status },
        dataBaru: { status: SetoranStatus.DITOLAK, catatan: alasan.trim() },
      });

      return { success: true };
    });

    if ('error' in result) {
      return result;
    }

    revalidatePath('/setoran');
    revalidatePath(`/setoran/${id}`);
    return result;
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
  if (!session?.user || !canAccessSetoran(session.user.role)) {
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
      ? conditions.reduce((acc, condition) => (acc ? sql`${acc} AND ${condition}` : condition))
      : undefined;

  const [setoranResult, totalResult] = await Promise.all([
    db
      .select({
        id: setoran.id,
        nomorSetoran: setoran.nomorSetoran,
        periode: setoran.periode,
        totalNominal: setoran.totalNominal,
        status: setoran.status,
        disetorPada: setoran.disetorPada,
        diverifikasiPada: setoran.diverifikasiPada,
        petugasNama: users.name,
      })
      .from(setoran)
      .leftJoin(users, eq(setoran.petugasId, users.id))
      .where(whereClause)
      .orderBy(desc(setoran.disetorPada))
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
  if (!session?.user || !canAccessSetoran(session.user.role)) {
    return null;
  }

  const setoranResult = await db
    .select({
      id: setoran.id,
      nomorSetoran: setoran.nomorSetoran,
      periode: setoran.periode,
      totalNominal: setoran.totalNominal,
      status: setoran.status,
      disetorPada: setoran.disetorPada,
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

  const setoranData = setoranResult[0];
  if (session.user.role === 'PETUGAS' && setoranData.petugasId !== session.user.id) {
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

  return { ...setoranData, details: detailResult };
}
