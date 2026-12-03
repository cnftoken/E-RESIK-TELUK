'use server';

import { format } from 'date-fns';
import { eq, and, desc, sql, count, ilike, or, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { db } from '@/db';
import { tunggakan, tunggakanTindakLanjut, tagihan, pelanggan, nomorUrut, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { Permission, TunggakanStatus, TagihanStatus, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { withAudit } from '@/server/services/audit';

const createTunggakanSchema = z.object({
  pelangganId: z.string().uuid(),
  tagihanIds: z.array(z.string().uuid()).min(1),
  catatan: z.string().max(500).optional().nullable(),
});

export async function createTunggakan(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TAGIHAN_GENERATE)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const pelangganId = formData.get('pelangganId');
  const tagihanIds = formData.getAll('tagihanIds') as string[];
  const catatan = formData.get('catatan')?.toString() || null;

  const parsed = createTunggakanSchema.safeParse({ pelangganId, tagihanIds, catatan });
  if (!parsed.success) {
    return { error: 'Data tidak valid' };
  }

  const {
    pelangganId: validatedPelangganId,
    tagihanIds: validatedTagihanIds,
    catatan: validatedCatatan,
  } = parsed.data;
  const isFeeOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFeeOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFeeOfficer && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  let tunggakanId: string;
  try {
    const pelangganResult = await db
      .select({ id: pelanggan.id, wilayahId: pelanggan.wilayahId })
      .from(pelanggan)
      .where(eq(pelanggan.id, validatedPelangganId))
      .limit(1);
    if (pelangganResult.length === 0) {
      return { error: 'Pelanggan tidak ditemukan' };
    }
    if (wilayahId && pelangganResult[0].wilayahId !== wilayahId) {
      return { error: 'Pelanggan berada di luar wilayah tugas.' };
    }

    const tagihanResult = await db
      .select({
        id: tagihan.id,
        nominal: tagihan.nominal,
        dibayar: tagihan.dibayar,
        status: tagihan.status,
      })
      .from(tagihan)
      .where(
        and(inArray(tagihan.id, validatedTagihanIds), eq(tagihan.pelangganId, validatedPelangganId))
      );

    if (tagihanResult.length !== validatedTagihanIds.length) {
      return { error: 'Beberapa tagihan tidak ditemukan' };
    }

    for (const t of tagihanResult) {
      if (t.status === TagihanStatus.LUNAS || t.status === TagihanStatus.DIBATALKAN) {
        return {
          error: 'Tidak dapat membuat tunggakan untuk tagihan yang sudah lunas atau dibatalkan',
        };
      }
    }

    const existingTunggakan = await db
      .select({ id: tunggakan.id })
      .from(tunggakan)
      .where(
        and(
          eq(tunggakan.pelangganId, validatedPelangganId),
          eq(tunggakan.status, TunggakanStatus.TERBUKA)
        )
      )
      .limit(1);

    if (existingTunggakan.length > 0) {
      return { error: 'Pelanggan sudah memiliki tunggakan terbuka' };
    }

    const totalNominal = tagihanResult.reduce((sum, t) => sum + (t.nominal - t.dibayar), 0n);

    const currentPeriode = format(new Date(), 'yyyy-MM');
    const nomorUrutResult = await db
      .select({ lastNumber: nomorUrut.lastNumber })
      .from(nomorUrut)
      .where(and(eq(nomorUrut.prefix, 'TNG'), eq(nomorUrut.periode, currentPeriode)))
      .limit(1);

    const nextNomorUrut = nomorUrutResult[0]?.lastNumber ?? 0;
    const nomorTunggakan = `TNG-${format(new Date(), 'yyyyMM')}-${String(nextNomorUrut + 1).padStart(6, '0')}`;

    const result = await db.transaction(async (tx) => {
      await tx
        .insert(nomorUrut)
        .values({ prefix: 'TNG', periode: currentPeriode, lastNumber: nextNomorUrut + 1 })
        .onConflictDoUpdate({
          target: [nomorUrut.prefix, nomorUrut.periode],
          set: { lastNumber: nextNomorUrut + 1 },
        });

      const [newTunggakan] = await tx
        .insert(tunggakan)
        .values({
          nomorTunggakan,
          pelangganId: validatedPelangganId,
          tagihanIds: validatedTagihanIds,
          totalNominal,
          status: TunggakanStatus.TERBUKA,
          catatan: validatedCatatan,
        })
        .returning({ id: tunggakan.id });

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TUNGGAKAN_CREATE',
        entitas: 'tunggakan',
        entitasId: newTunggakan.id,
        dataBaru: {
          nomorTunggakan,
          totalNominal: totalNominal.toString(),
          status: TunggakanStatus.TERBUKA,
        },
      });

      return { success: true, tunggakanId: newTunggakan.id, nomorTunggakan };
    });

    tunggakanId = result.tunggakanId;
    revalidatePath('/tunggakan');
  } catch {
    return { error: 'Gagal membuat tunggakan' };
  }
  redirect(`/tunggakan/${tunggakanId}`);
}

export async function startPenagihan(id: string, _formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TUNGGAKAN_PROSES)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const isFeeOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFeeOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFeeOfficer && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  const current = await db
    .select({ id: tunggakan.id, status: tunggakan.status, wilayahId: pelanggan.wilayahId })
    .from(tunggakan)
    .innerJoin(pelanggan, eq(tunggakan.pelangganId, pelanggan.id))
    .where(and(eq(tunggakan.id, id), wilayahId ? eq(pelanggan.wilayahId, wilayahId) : undefined))
    .limit(1);
  if (current.length === 0) {
    return { error: 'Tunggakan tidak ditemukan' };
  }

  if (current[0].status !== TunggakanStatus.TERBUKA) {
    return { error: 'Tunggakan sudah dalam penagihan atau selesai' };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(tunggakan)
        .set({
          status: TunggakanStatus.DALAM_PENAGIHAN,
          ditagihOleh: session.user.id,
          ditagihPada: new Date(),
        })
        .where(eq(tunggakan.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TUNGGAKAN_PENAGIHAN',
        entitas: 'tunggakan',
        entitasId: id,
        dataLama: { status: current[0].status },
        dataBaru: { status: TunggakanStatus.DALAM_PENAGIHAN },
      });
    });

    revalidatePath('/tunggakan');
    revalidatePath(`/tunggakan/${id}`);

    return { success: true };
  } catch {
    return { error: 'Gagal memulai penagihan' };
  }
}

const followUpSchema = z.object({
  tanggal: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      const [year, month, day] = value.split('-').map(Number);
      const date = new Date(Date.UTC(year, month - 1, day));
      return (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() + 1 === month &&
        date.getUTCDate() === day
      );
    }, 'Tanggal tindak lanjut tidak valid'),
  hasil: z.string().trim().min(1).max(80),
  catatan: z.string().trim().min(1).max(2000),
});

export async function addTunggakanFollowUp(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TUNGGAKAN_PROSES)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = followUpSchema.safeParse({
    tanggal: formData.get('tanggal'),
    hasil: formData.get('hasil'),
    catatan: formData.get('catatan'),
  });
  if (!parsed.success) {
    return { error: 'Tanggal, hasil, dan catatan tindak lanjut wajib diisi dengan benar.' };
  }

  const isFeeOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFeeOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFeeOfficer && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  const now = new Date();
  try {
    await db.transaction(async (tx) => {
      const [current] = await tx
        .select({
          id: tunggakan.id,
          status: tunggakan.status,
          ditagihOleh: tunggakan.ditagihOleh,
          ditagihPada: tunggakan.ditagihPada,
        })
        .from(tunggakan)
        .innerJoin(pelanggan, eq(tunggakan.pelangganId, pelanggan.id))
        .where(
          and(
            eq(tunggakan.id, id),
            wilayahId ? eq(pelanggan.wilayahId, wilayahId) : undefined
          )
        )
        .for('update')
        .limit(1);

      if (!current) throw new Error('Tunggakan tidak ditemukan.');
      if (
        current.status !== TunggakanStatus.TERBUKA &&
        current.status !== TunggakanStatus.DALAM_PENAGIHAN
      ) {
        throw new Error('Tindak lanjut hanya dapat dicatat untuk tunggakan yang masih aktif.');
      }

      const tanggal = new Date(`${parsed.data.tanggal}T00:00:00+07:00`);
      await tx.insert(tunggakanTindakLanjut).values({
        tunggakanId: id,
        petugasId: session.user.id,
        tanggal,
        hasil: parsed.data.hasil,
        catatan: parsed.data.catatan,
      });

      await tx
        .update(tunggakan)
        .set({
          status: TunggakanStatus.DALAM_PENAGIHAN,
          ditagihOleh: current.ditagihOleh ?? session.user.id,
          ditagihPada: current.ditagihPada ?? now,
          updatedAt: now,
        })
        .where(eq(tunggakan.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TUNGGAKAN_FOLLOW_UP',
        entitas: 'tunggakan',
        entitasId: id,
        dataBaru: {
          tanggal: tanggal.toISOString(),
          hasil: parsed.data.hasil,
          catatan: parsed.data.catatan,
          status: TunggakanStatus.DALAM_PENAGIHAN,
        },
      });
    });

    revalidatePath('/tunggakan');
    revalidatePath(`/tunggakan/${id}`);
    return { success: 'Tindak lanjut penagihan berhasil dicatat.' };
  } catch (error) {
    const knownErrors = [
      'Tunggakan tidak ditemukan.',
      'Tindak lanjut hanya dapat dicatat untuk tunggakan yang masih aktif.',
    ];
    return {
      error:
        error instanceof Error && knownErrors.includes(error.message)
          ? error.message
          : 'Gagal mencatat tindak lanjut penagihan. Silakan muat ulang halaman dan coba kembali.',
    };
  }
}

export async function cancelTunggakan(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TUNGGAKAN_BATALKAN)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const alasan = formData.get('alasan');
  if (!alasan || typeof alasan !== 'string' || alasan.trim().length === 0) {
    return { error: 'Alasan pembatalan wajib diisi' };
  }

  const current = await db.select().from(tunggakan).where(eq(tunggakan.id, id)).limit(1);
  if (current.length === 0) {
    return { error: 'Tunggakan tidak ditemukan' };
  }

  if (
    current[0].status === TunggakanStatus.LUNAS ||
    current[0].status === TunggakanStatus.DIBATALKAN
  ) {
    return { error: 'Tunggakan sudah selesai atau dibatalkan' };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(tunggakan)
        .set({
          status: TunggakanStatus.DIBATALKAN,
          catatan: alasan,
        })
        .where(eq(tunggakan.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TUNGGAKAN_CANCEL',
        entitas: 'tunggakan',
        entitasId: id,
        dataLama: { status: current[0].status },
        dataBaru: { status: TunggakanStatus.DIBATALKAN, catatan: alasan },
      });
    });

    revalidatePath('/tunggakan');
    revalidatePath(`/tunggakan/${id}`);

    return { success: true };
  } catch {
    return { error: 'Gagal membatalkan tunggakan' };
  }
}

export async function getTunggakanList(searchParams: {
  page?: number;
  search?: string;
  status?: string;
}) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TUNGGAKAN_BACA)) {
    return { error: 'Tidak berhak mengakses tunggakan.' };
  }

  const isFeeOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFeeOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFeeOfficer && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }
  const PAGE_SIZE = 25;
  const { page = 1, search = '', status = '' } = searchParams;
  const offset = (page - 1) * PAGE_SIZE;

  const conditions = [];
  if (search) {
    conditions.push(
      or(
        ilike(tunggakan.nomorTunggakan, `%${search}%`),
        ilike(pelanggan.nama, `%${search}%`),
        ilike(pelanggan.nomorPelanggan, `%${search}%`)
      )
    );
  }
  if (status) {
    conditions.push(eq(tunggakan.status, status as TunggakanStatus));
  }
  if (wilayahId) {
    conditions.push(eq(pelanggan.wilayahId, wilayahId));
  }

  const whereClause =
    conditions.length > 0
      ? conditions.reduce((acc, c) => (acc ? sql`${acc} AND ${c}` : c))
      : undefined;

  const [tunggakanResult, totalResult] = await Promise.all([
    db
      .select({
        id: tunggakan.id,
        nomorTunggakan: tunggakan.nomorTunggakan,
        pelangganId: tunggakan.pelangganId,
        totalNominal: tunggakan.totalNominal,
        status: tunggakan.status,
        ditagihPada: tunggakan.ditagihPada,
        lunasPada: tunggakan.lunasPada,
        pelangganNama: pelanggan.nama,
        pelangganKode: pelanggan.nomorPelanggan,
        pelangganRt: pelanggan.rt,
        pelangganRw: pelanggan.rw,
        petugasNama: users.name,
      })
      .from(tunggakan)
      .leftJoin(pelanggan, eq(tunggakan.pelangganId, pelanggan.id))
      .leftJoin(users, eq(tunggakan.ditagihOleh, users.id))
      .where(whereClause)
      .orderBy(desc(tunggakan.createdAt))
      .limit(PAGE_SIZE)
      .offset(offset),
    db
      .select({ count: count() })
      .from(tunggakan)
      .leftJoin(pelanggan, eq(tunggakan.pelangganId, pelanggan.id))
      .where(whereClause),
  ]);

  return {
    data: tunggakanResult,
    total: totalResult[0]?.count ?? 0,
  };
}

export async function getTunggakanDetail(id: string) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TUNGGAKAN_BACA)) {
    return null;
  }

  const isFeeOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFeeOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFeeOfficer && !wilayahId) {
    return null;
  }

  const tunggakanResult = await db
    .select({
      id: tunggakan.id,
      nomorTunggakan: tunggakan.nomorTunggakan,
      pelangganId: tunggakan.pelangganId,
      tagihanIds: tunggakan.tagihanIds,
      totalNominal: tunggakan.totalNominal,
      status: tunggakan.status,
      ditagihOleh: tunggakan.ditagihOleh,
      ditagihPada: tunggakan.ditagihPada,
      lunasPada: tunggakan.lunasPada,
      catatan: tunggakan.catatan,
      pelangganNama: pelanggan.nama,
      pelangganKode: pelanggan.nomorPelanggan,
      pelangganAlamat: pelanggan.alamat,
      pelangganRt: pelanggan.rt,
      pelangganRw: pelanggan.rw,
      pelangganWilayahId: pelanggan.wilayahId,
      petugasNama: users.name,
    })
    .from(tunggakan)
    .leftJoin(pelanggan, eq(tunggakan.pelangganId, pelanggan.id))
    .leftJoin(users, eq(tunggakan.ditagihOleh, users.id))
    .where(and(eq(tunggakan.id, id), wilayahId ? eq(pelanggan.wilayahId, wilayahId) : undefined))
    .limit(1);

  if (tunggakanResult.length === 0) {
    return null;
  }

  const t = tunggakanResult[0];

  const tagihanIds = t.tagihanIds as string[];
  const tagihanResult =
    tagihanIds.length > 0
      ? await db
          .select({
            id: tagihan.id,
            nomorTagihan: tagihan.nomorTagihan,
            periode: tagihan.periode,
            nominal: tagihan.nominal,
            dibayar: tagihan.dibayar,
            status: tagihan.status,
            jatuhTempo: tagihan.jatuhTempo,
          })
          .from(tagihan)
          .where(inArray(tagihan.id, tagihanIds))
          .orderBy(tagihan.jatuhTempo)
      : [];

  return { ...t, tagihan: tagihanResult };
}

export async function checkAndUpdateTunggakanStatus(pelangganId: string) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TAGIHAN_GENERATE)) {
    return { error: 'Tidak berhak mengakses' };
  }
  const wilayahId =
    session.user.role === UserRole.SEKSI_IURAN ? (session.user.wilayahId ?? undefined) : undefined;
  if (session.user.role === UserRole.SEKSI_IURAN && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  if (wilayahId) {
    const customer = await db
      .select({ id: pelanggan.id })
      .from(pelanggan)
      .where(and(eq(pelanggan.id, pelangganId), eq(pelanggan.wilayahId, wilayahId)))
      .limit(1);
    if (!customer[0]) {
      return { error: 'Pelanggan berada di luar wilayah tugas.' };
    }
  }

  const openTunggakan = await db
    .select({ id: tunggakan.id, tagihanIds: tunggakan.tagihanIds })
    .from(tunggakan)
    .where(
      and(
        eq(tunggakan.pelangganId, pelangganId),
        eq(tunggakan.status, TunggakanStatus.DALAM_PENAGIHAN)
      )
    )
    .limit(1);

  if (openTunggakan.length === 0) {
    return { success: true };
  }

  const t = openTunggakan[0];
  const tagihanIds = t.tagihanIds as string[];

  const tagihanResult = await db
    .select({ status: tagihan.status })
    .from(tagihan)
    .where(inArray(tagihan.id, tagihanIds));

  const allLunas =
    tagihanResult.length > 0 && tagihanResult.every((tag) => tag.status === TagihanStatus.LUNAS);

  if (allLunas) {
    await db.transaction(async (tx) => {
      await tx
        .update(tunggakan)
        .set({
          status: TunggakanStatus.LUNAS,
          lunasPada: new Date(),
        })
        .where(eq(tunggakan.id, t.id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TUNGGAKAN_LUNAS',
        entitas: 'tunggakan',
        entitasId: t.id,
        dataBaru: { status: TunggakanStatus.LUNAS },
      });
    });
  }

  return { success: true };
}
