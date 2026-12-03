'use server';

import { fromZonedTime } from 'date-fns-tz';
import { and, count, desc, eq, gte, inArray, isNull, lt, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/db';
import {
  bukuKas,
  setoran,
  setoranPembayaran,
  pembayaran,
  permintaanPersetujuan,
  nomorUrut,
  users,
  pelanggan,
} from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import {
  BukuKasStatus,
  PembayaranMetode,
  PermintaanPersetujuanStatus,
  Permission,
  SetoranStatus,
  UserRole,
  hasPermission,
} from '@/lib/domain';
import { formatWIB } from '@/lib/wib';
import { withAudit } from '@/server/services/audit';
import {
  areSetoranPaymentsConsistent,
  hasValidDiscrepancyReason,
  reconcileSetoran,
} from '@/server/services/setoran-reconciliation';

const createSetoranSchema = z.object({
  periode: z.string().regex(/^\d{4}-\d{2}$/),
  pembayaranIds: z
    .array(z.string().uuid())
    .min(1)
    .refine((ids) => new Set(ids).size === ids.length, 'Pembayaran tidak boleh duplikat'),
  catatan: z.string().max(500).optional().nullable(),
  totalDisetor: z
    .string()
    .regex(/^\d{1,15}$/, 'Jumlah uang disetor harus berupa angka bulat non-negatif'),
  alasanSelisih: z.string().max(500).optional().nullable(),
});

function canAccessSetoran(role: string): boolean {
  return hasPermission(role as UserRole, Permission.SETORAN_AJUHKAN);
}

function canVerifySetoran(role: string): boolean {
  return hasPermission(role as UserRole, Permission.SETORAN_VERIFIKASI);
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
    totalDisetor: formData.get('totalDisetor'),
    alasanSelisih: formData.get('alasanSelisih')?.toString() || null,
  });
  if (!parsed.success) {
    return { error: 'Data setoran tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  const {
    periode,
    pembayaranIds,
    catatan,
    totalDisetor: totalDisetorInput,
    alasanSelisih,
  } = parsed.data;
  const recordedAt = new Date();
  const totalDisetor = BigInt(totalDisetorInput);
  const todayWIB = formatWIB(recordedAt, 'yyyy-MM-dd');
  const dayStart = fromZonedTime(`${todayWIB}T00:00:00`, 'Asia/Jakarta');
  const nextDayStart = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  const nomorPeriode = formatWIB(recordedAt, 'yyyy-MM');
  const nomorBulan = formatWIB(recordedAt, 'yyyyMM');
  if (periode !== nomorPeriode) {
    return { error: 'Setoran hanya dapat diajukan untuk periode berjalan.' };
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [cashBook] = await tx
        .select({ status: bukuKas.status })
        .from(bukuKas)
        .where(eq(bukuKas.periode, periode))
        .for('update')
        .limit(1);
      if (cashBook?.status === BukuKasStatus.DITUTUP) {
        return {
          error: 'Buku kas periode ini sudah ditutup. Buka kembali sebelum menerima setoran.',
        };
      }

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
            isNull(pembayaran.dibatalkanPada),
            gte(pembayaran.dicatatPada, dayStart),
            lt(pembayaran.dicatatPada, nextDayStart)
          )
        )
        .for('update');

      if (paymentRows.length !== pembayaranIds.length) {
        return {
          error: 'Pembayaran harus berupa pembayaran tunai aktif yang dicatat oleh akun Anda',
        };
      }

      const pendingCancellation = await tx
        .select({ id: permintaanPersetujuan.id })
        .from(permintaanPersetujuan)
        .where(
          and(
            eq(permintaanPersetujuan.jenis, 'PEMBAYARAN_BATAL'),
            eq(permintaanPersetujuan.status, PermintaanPersetujuanStatus.MENUNGGU),
            inArray(
              sql<string>`${permintaanPersetujuan.payload}::jsonb ->> 'pembayaranId'`,
              pembayaranIds
            )
          )
        )
        .limit(1);
      if (pendingCancellation.length > 0) {
        return {
          error:
            'Pembayaran dengan permintaan pembatalan tertunda tidak dapat diserahkan sebagai setoran.',
        };
      }

      const assignedPayments = await tx
        .select({
          pembayaranId: setoranPembayaran.pembayaranId,
          setoranId: setoranPembayaran.setoranId,
        })
        .from(setoranPembayaran)
        .where(inArray(setoranPembayaran.pembayaranId, pembayaranIds));

      const totalNominal = paymentRows.reduce((sum, payment) => sum + payment.nominal, 0n);
      if (!hasValidDiscrepancyReason(totalNominal, totalDisetor, alasanSelisih)) {
        return {
          error: 'Alasan selisih wajib diisi ketika uang disetor berbeda dari total tercatat',
        };
      }

      if (assignedPayments.length > 0) {
        if (assignedPayments.length !== pembayaranIds.length) {
          return {
            error: 'Pembayaran campuran: sebagian sudah masuk setoran harian dan sebagian belum.',
          };
        }
        const depositIds = new Set(assignedPayments.map((item) => item.setoranId));
        if (depositIds.size !== 1) {
          return { error: 'Pembayaran terpilih berasal dari lebih dari satu setoran.' };
        }
        const depositId = assignedPayments[0].setoranId;
        const [existingDeposit] = await tx
          .select()
          .from(setoran)
          .where(
            and(
              eq(setoran.id, depositId),
              eq(setoran.petugasId, session.user.id),
              eq(setoran.status, SetoranStatus.DIAJUKAN),
              isNull(setoran.totalDisetor)
            )
          )
          .for('update')
          .limit(1);
        if (!existingDeposit) {
          return {
            error: 'Setoran harian sudah diserahkan, diverifikasi, atau bukan milik akun Anda.',
          };
        }

        const allDepositPayments = await tx
          .select({ pembayaranId: setoranPembayaran.pembayaranId })
          .from(setoranPembayaran)
          .where(eq(setoranPembayaran.setoranId, depositId));
        const submittedIds = new Set(pembayaranIds);
        if (
          allDepositPayments.length !== submittedIds.size ||
          allDepositPayments.some((item) => !submittedIds.has(item.pembayaranId))
        ) {
          return { error: 'Semua pembayaran dalam setoran harian harus diserahkan bersama.' };
        }
        if (existingDeposit.totalNominal !== totalNominal) {
          return { error: 'Total pembayaran tidak cocok dengan total setoran harian.' };
        }

        const alasanFinal = totalDisetor === totalNominal ? null : (alasanSelisih?.trim() ?? null);
        await tx
          .update(setoran)
          .set({
            totalDisetor,
            disetorPada: recordedAt,
            alasanSelisih: alasanFinal,
            catatan: catatan ?? existingDeposit.catatan,
            updatedAt: recordedAt,
          })
          .where(eq(setoran.id, depositId));

        await withAudit(tx, {
          userId: session.user.id,
          aksi: 'SETORAN_SUBMIT',
          entitas: 'setoran',
          entitasId: depositId,
          dataLama: {
            totalDisetor: null,
            status: existingDeposit.status,
          },
          dataBaru: {
            nomorSetoran: existingDeposit.nomorSetoran,
            totalNominal: totalNominal.toString(),
            totalDisetor: totalDisetor.toString(),
            alasanSelisih: alasanFinal,
            pembayaranIds,
          },
        });

        return {
          success: true,
          setoranId: depositId,
          nomorSetoran: existingDeposit.nomorSetoran,
        };
      }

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
          totalDisetor,
          alasanSelisih: totalDisetor === totalNominal ? null : alasanSelisih?.trim(),
          status: SetoranStatus.DIAJUKAN,
          disetorPada: recordedAt,
          catatan,
        })
        .returning({ id: setoran.id });

      if (!newSetoran) {
        throw new Error('Setoran tidak berhasil disimpan');
      }

      await tx.insert(setoranPembayaran).values(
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
          totalDisetor: totalDisetor.toString(),
          alasanSelisih: totalDisetor === totalNominal ? null : alasanSelisih?.trim(),
          pembayaranIds,
          status: SetoranStatus.DIAJUKAN,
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
      const [snapshot] = await tx
        .select({ periode: setoran.periode })
        .from(setoran)
        .where(eq(setoran.id, id))
        .limit(1);
      if (!snapshot) return { error: 'Setoran tidak ditemukan' };

      const [cashBook] = await tx
        .select({ status: bukuKas.status })
        .from(bukuKas)
        .where(eq(bukuKas.periode, snapshot.periode))
        .for('update')
        .limit(1);
      if (cashBook?.status === BukuKasStatus.DITUTUP) {
        return {
          error: 'Buku kas periode ini sudah ditutup. Buka kembali sebelum memverifikasi setoran.',
        };
      }

      const paymentIds = await tx
        .select({ id: setoranPembayaran.pembayaranId })
        .from(setoranPembayaran)
        .where(eq(setoranPembayaran.setoranId, id))
        .orderBy(setoranPembayaran.pembayaranId);

      if (paymentIds.length > 0) {
        await tx
          .select({ id: pembayaran.id })
          .from(pembayaran)
          .where(
            inArray(
              pembayaran.id,
              paymentIds.map((payment) => payment.id)
            )
          )
          .orderBy(pembayaran.id)
          .for('update');
      }

      const [current] = await tx
        .select()
        .from(setoran)
        .where(eq(setoran.id, id))
        .for('update')
        .limit(1);
      if (!current) return { error: 'Setoran tidak ditemukan' };
      if (current.petugasId === session.user.id) {
        return { error: 'Pengaju setoran tidak boleh memverifikasi setoran sendiri.' };
      }
      if (current.status !== SetoranStatus.DIAJUKAN) {
        return { error: 'Setoran sudah diverifikasi atau ditolak' };
      }

      const linkedPayments = await tx
        .select({
          detailNominal: setoranPembayaran.nominal,
          paymentNominal: pembayaran.nominal,
          metode: pembayaran.metode,
          dibatalkanPada: pembayaran.dibatalkanPada,
          dicatatOleh: pembayaran.dicatatOleh,
        })
        .from(setoranPembayaran)
        .innerJoin(pembayaran, eq(setoranPembayaran.pembayaranId, pembayaran.id))
        .where(eq(setoranPembayaran.setoranId, id));

      if (!areSetoranPaymentsConsistent(current.totalNominal, current.petugasId, linkedPayments)) {
        return {
          error: 'Rekonsiliasi ditolak: rincian pembayaran tidak konsisten dengan total setoran',
        };
      }

      if (current.totalDisetor === null) {
        return {
          error:
            'Jumlah uang fisik belum dicatat. Setoran lama perlu direkonsiliasi terlebih dahulu.',
        };
      }

      const reconciliation = reconcileSetoran(current.totalNominal, current.totalDisetor);
      if (
        !hasValidDiscrepancyReason(
          current.totalNominal,
          current.totalDisetor,
          current.alasanSelisih
        )
      ) {
        return { error: 'Alasan selisih wajib diisi sebelum verifikasi' };
      }

      const verifiedStatus = reconciliation.verifiedStatus;
      const verifiedAt = new Date();

      await tx
        .update(setoran)
        .set({
          status: verifiedStatus,
          diverifikasiOleh: session.user.id,
          diverifikasiPada: verifiedAt,
          updatedAt: verifiedAt,
        })
        .where(eq(setoran.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'SETORAN_VERIFY',
        entitas: 'setoran',
        entitasId: id,
        dataLama: {
          status: current.status,
          totalNominal: current.totalNominal.toString(),
          totalDisetor: current.totalDisetor.toString(),
        },
        dataBaru: {
          status: verifiedStatus,
          totalNominal: current.totalNominal.toString(),
          totalDisetor: current.totalDisetor.toString(),
          selisih: reconciliation.selisih.toString(),
          alasanSelisih: current.alasanSelisih,
        },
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
    return { error: 'Alasan permintaan perbaikan wajib diisi' };
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [current] = await tx.select().from(setoran).where(eq(setoran.id, id)).for('update');
      if (!current) return { error: 'Setoran tidak ditemukan' };
      if (current.petugasId === session.user.id) {
        return { error: 'Pengaju setoran tidak boleh meminta perbaikan atas setoran sendiri.' };
      }
      if (current.status !== SetoranStatus.DIAJUKAN) {
        return { error: 'Hanya setoran yang diajukan yang dapat diminta perbaikan' };
      }

      await tx
        .update(setoran)
        .set({
          totalDisetor: null,
          alasanSelisih: null,
          diverifikasiOleh: null,
          diverifikasiPada: null,
          catatan: alasan.trim(),
          updatedAt: new Date(),
        })
        .where(eq(setoran.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'SETORAN_PERBAIKAN_DIMINTA',
        entitas: 'setoran',
        entitasId: id,
        dataLama: {
          status: current.status,
          totalDisetor: current.totalDisetor?.toString() ?? null,
          alasanSelisih: current.alasanSelisih,
        },
        dataBaru: {
          status: SetoranStatus.DIAJUKAN,
          totalDisetor: null,
          catatan: alasan.trim(),
          tindakan: 'petugas harus mengirim ulang jumlah setoran',
        },
      });

      return { success: true as const };
    });

    if ('error' in result) return result;
    revalidatePath('/setoran');
    revalidatePath(`/setoran/${id}`);
    revalidatePath('/kas');
    return result;
  } catch {
    return { error: 'Gagal meminta perbaikan setoran' };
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
  if (session.user.role === UserRole.SEKSI_IURAN) {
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
  if (session.user.role === UserRole.SEKSI_IURAN && setoranData.petugasId !== session.user.id) {
    return null;
  }

  const detailResult = await db
    .select({
      id: setoranPembayaran.id,
      pembayaranId: setoranPembayaran.pembayaranId,
      nominal: setoranPembayaran.nominal,
      pembayaranNomor: pembayaran.nomorPembayaran,
      pembayaranNominal: pembayaran.nominal,
      pembayaranMetode: pembayaran.metode,
      pembayaranDicatatPada: pembayaran.dicatatPada,
      pelangganNama: pelanggan.nama,
      pelangganKode: pelanggan.nomorPelanggan,
    })
    .from(setoranPembayaran)
    .leftJoin(pembayaran, eq(setoranPembayaran.pembayaranId, pembayaran.id))
    .leftJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
    .where(eq(setoranPembayaran.setoranId, id))
    .orderBy(pembayaran.dicatatPada);

  return { ...setoranData, details: detailResult };
}
