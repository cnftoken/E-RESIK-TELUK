'use server';

import { and, eq, inArray, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/db';
import {
  kreditLedger,
  pelanggan,
  pembayaran,
  pembayaranAlokasi,
  pembayaranAlokasiReversal,
  pembayaranRekonsiliasi,
  permintaanPersetujuan,
  tagihan,
  setoran,
  setoranPembayaran,
} from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import {
  PembayaranMetode,
  PelangganStatus,
  Permission,
  PermintaanPersetujuanStatus,
  SetoranStatus,
  StatusPembayaran,
  TagihanStatus,
  UserRole,
} from '@/lib/domain';
import { tanggalWib } from '@/lib/wib';
import { userHasPermission } from '@/server/auth/access';
import { withAudit } from '@/server/services/audit';
import { listPembayaran, getPembayaranDetail, recordPayment } from '@/server/services/pembayaran';
import { detachPaymentFromDraftSetoran } from '@/server/services/setoran-reconciliation';

const createPembayaranSchema = z.object({
  pelangganId: z.string().uuid(),
  nominal: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  metode: z.nativeEnum(PembayaranMetode),
  referensi: z.string().trim().max(100).optional().nullable(),
  idempotencyKey: z.string().trim().min(16).max(100),
  dicatatPada: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
});

const listPembayaranSchema = z.object({
  page: z.number().int().min(1).max(100_000).optional(),
  pageSize: z.number().int().min(1).max(100).optional(),
  search: z.string().trim().max(100).optional(),
  metode: z.nativeEnum(PembayaranMetode).optional(),
  pelangganId: z.string().uuid().optional(),
});

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message === 'PAYMENT_LEGACY_REKONSILIASI_REQUIRED') {
    return 'Pembayaran historis belum direkonsiliasi. Pembatalan ditolak untuk melindungi saldo tagihan.';
  }
  if (error instanceof Error && error.message === 'PAYMENT_SETORAN_REKONSILIASI_REQUIRED') {
    return 'Pembayaran sudah masuk setoran. Pembatalan harus melalui rekonsiliasi setoran terlebih dahulu.';
  }
  if (error instanceof Error && error.message === 'PAYMENT_ALLOCATION_MISSING') {
    return 'Alokasi pembayaran tidak ditemukan. Pembayaran harus direkonsiliasi sebelum dibatalkan.';
  }
  return 'Transaksi pembayaran gagal diproses.';
}

export async function createPembayaran(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PEMBAYARAN_CATAT)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = createPembayaranSchema.safeParse({
    pelangganId: formData.get('pelangganId'),
    nominal: formData.get('nominal'),
    metode: formData.get('metode'),
    referensi: formData.get('referensi') || null,
    idempotencyKey: formData.get('idempotencyKey'),
    dicatatPada: formData.get('dicatatPada'),
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  const { pelangganId, nominal, metode, referensi, idempotencyKey, dicatatPada } = parsed.data;
  const isFieldOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFieldOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFieldOfficer && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  if (['transfer', 'ewallet'].includes(metode) && !referensi) {
    return { error: 'Referensi wajib diisi untuk pembayaran transfer dan e-wallet.' };
  }
  if (
    metode === PembayaranMetode.TUNAI &&
    session.user.role === UserRole.SEKSI_IURAN &&
    tanggalWib(new Date(`${dicatatPada}:00+07:00`)) !== tanggalWib(new Date())
  ) {
    return {
      error:
        'Pembayaran tunai petugas harus dicatat pada tanggal WIB hari ini agar masuk ke setoran harian.',
    };
  }

  let pembayaranId: string;
  let nomorKuitansi: string;
  try {
    const result = await db.transaction((tx) =>
      recordPayment(tx, {
        pelangganId,
        nominal: BigInt(nominal),
        metode,
        referensi: referensi || null,
        idempotencyKey,
        dicatatPada: new Date(`${dicatatPada}:00+07:00`),
        dicatatOleh: session.user.id,
        isFieldOfficer,
        wilayahId,
      })
    );
    pembayaranId = result.id;
    nomorKuitansi = result.nomorKuitansi;
  } catch (error) {
    return {
      error:
        error instanceof Error && error.message.includes('Pelanggan')
          ? error.message
          : 'Gagal mencatat pembayaran.',
    };
  }

  revalidatePath('/pembayaran');
  revalidatePath('/tagihan');
  revalidatePath('/dashboard');
  revalidatePath('/setoran');
  return { success: true, pembayaranId, nomorPembayaran: nomorKuitansi };
}

export async function cancelPembayaran(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PEMBAYARAN_AJUKAN_BATAL)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const alasan = formData.get('alasan');
  if (typeof alasan !== 'string' || alasan.trim().length < 5 || alasan.trim().length > 1000) {
    return { error: 'Alasan pembatalan wajib diisi (5–1.000 karakter).' };
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [payment] = await tx
        .select()
        .from(pembayaran)
        .where(eq(pembayaran.id, id))
        .for('update')
        .limit(1);
      if (!payment) throw new Error('Pembayaran tidak ditemukan.');

      // A fee officer may only request cancellation for payments belonging to
      // the currently assigned region. Re-check the customer's region while
      // holding a row lock so a forged payment ID cannot cross the region boundary.
      if (session.user.role === UserRole.SEKSI_IURAN) {
        const [customer] = await tx
          .select({ wilayahId: pelanggan.wilayahId })
          .from(pelanggan)
          .where(eq(pelanggan.id, payment.pelangganId))
          .for('update')
          .limit(1);
        if (!session.user.wilayahId || customer?.wilayahId !== session.user.wilayahId) {
          throw new Error('Pembayaran tidak ditemukan.');
        }
      }

      if (payment.dibatalkanPada) throw new Error('Pembayaran sudah dibatalkan.');

      const [depositLink] = await tx
        .select({ setoranId: setoranPembayaran.setoranId })
        .from(setoranPembayaran)
        .where(eq(setoranPembayaran.pembayaranId, id))
        .limit(1);
      if (depositLink) {
        const [deposit] = await tx
          .select({
            status: setoran.status,
            totalDisetor: setoran.totalDisetor,
          })
          .from(setoran)
          .where(eq(setoran.id, depositLink.setoranId))
          .for('update')
          .limit(1);
        if (
          !deposit ||
          deposit.status !== SetoranStatus.DIAJUKAN ||
          deposit.totalDisetor !== null
        ) {
          throw new Error('PAYMENT_SETORAN_REKONSILIASI_REQUIRED');
        }
      }

      const [legacy] = await tx
        .select({ id: pembayaranRekonsiliasi.id })
        .from(pembayaranRekonsiliasi)
        .where(
          and(
            eq(pembayaranRekonsiliasi.pembayaranId, id),
            eq(pembayaranRekonsiliasi.status, 'perlu_rekonsiliasi')
          )
        )
        .limit(1);
      if (legacy) throw new Error('PAYMENT_LEGACY_REKONSILIASI_REQUIRED');

      const [existingRequest] = await tx
        .select({ id: permintaanPersetujuan.id })
        .from(permintaanPersetujuan)
        .where(
          and(
            eq(permintaanPersetujuan.jenis, 'PEMBAYARAN_BATAL'),
            eq(permintaanPersetujuan.status, PermintaanPersetujuanStatus.MENUNGGU),
            sql`${permintaanPersetujuan.payload}::jsonb ->> 'pembayaranId' = ${id}`
          )
        )
        .limit(1);
      if (existingRequest) {
        return {
          error: 'Sudah ada permintaan pembatalan yang menunggu persetujuan untuk pembayaran ini.',
        };
      }

      const payload = JSON.stringify({
        pembayaranId: id,
        alasan: alasan.trim(),
        diajukanOleh: session.user.id,
        diajukanPada: new Date().toISOString(),
      });

      const [request] = await tx
        .insert(permintaanPersetujuan)
        .values({
          jenis: 'PEMBAYARAN_BATAL',
          payload,
          diajukanOleh: session.user.id,
          status: PermintaanPersetujuanStatus.MENUNGGU,
        })
        .returning({ id: permintaanPersetujuan.id });

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'PEMBAYARAN_CANCEL_REQUEST',
        entitas: 'permintaan_persetujuan',
        entitasId: request.id,
        dataBaru: {
          pembayaranId: id,
          alasan: alasan.trim(),
          status: PermintaanPersetujuanStatus.MENUNGGU,
        },
      });

      return {
        success: true as const,
        message: 'Permintaan pembatalan diajukan. Menunggu persetujuan Ketua.',
      };
    });

    if ('error' in result) return result;
    revalidatePath('/pembayaran');
    return result;
  } catch (error) {
    if (
      error instanceof Error &&
      [
        'PAYMENT_LEGACY_REKONSILIASI_REQUIRED',
        'PAYMENT_ALLOCATION_MISSING',
        'PAYMENT_SETORAN_REKONSILIASI_REQUIRED',
      ].includes(error.message)
    ) {
      return { error: getErrorMessage(error) };
    }
    return {
      error:
        error instanceof Error && /tidak ditemukan|sudah dibatalkan/i.test(error.message)
          ? error.message
          : getErrorMessage(error),
    };
  }
}

export async function approvePembayaranCancel(id: string) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PEMBAYARAN_SETUJUI_BATAL)) {
    return { error: 'Tidak berhak menyetujui pembatalan' };
  }

  // Find the pending approval request
  const requestRows = await db
    .select()
    .from(permintaanPersetujuan)
    .where(
      and(
        eq(permintaanPersetujuan.jenis, 'PEMBAYARAN_BATAL'),
        eq(permintaanPersetujuan.status, PermintaanPersetujuanStatus.MENUNGGU),
        sql`${permintaanPersetujuan.payload}::jsonb ->> 'pembayaranId' = ${id}`
      )
    )
    .limit(1);

  const request = requestRows[0];
  if (!request) {
    return { error: 'Permintaan pembatalan tidak ditemukan atau sudah diproses.' };
  }
  if (request.diajukanOleh === session.user.id) {
    return { error: 'Pengaju permintaan tidak boleh menyetujui pembatalannya sendiri.' };
  }

  const payload = JSON.parse(request.payload);
  const pembayaranId = payload.pembayaranId;

  try {
    await db.transaction(async (tx) => {
      const [lockedRequest] = await tx
        .select()
        .from(permintaanPersetujuan)
        .where(
          and(
            eq(permintaanPersetujuan.id, request.id),
            eq(permintaanPersetujuan.status, PermintaanPersetujuanStatus.MENUNGGU)
          )
        )
        .for('update')
        .limit(1);
      if (!lockedRequest) {
        throw new Error('Permintaan pembatalan sudah diproses oleh pengguna lain.');
      }
      if (lockedRequest.diajukanOleh === session.user.id) {
        throw new Error('Pengaju permintaan tidak boleh menyetujui pembatalannya sendiri.');
      }

      // Lock the payment row
      const paymentRows = await tx
        .select()
        .from(pembayaran)
        .where(eq(pembayaran.id, pembayaranId))
        .for('update')
        .limit(1);
      const payment = paymentRows[0];
      if (!payment) throw new Error('Pembayaran tidak ditemukan.');
      if (payment.dibatalkanPada) throw new Error('Pembayaran sudah dibatalkan.');

      const detachedSetoran = await detachPaymentFromDraftSetoran(tx, {
        pembayaranId,
        nominal: payment.nominal,
        userId: session.user.id,
        alasan: payload.alasan,
      });

      const legacy = await tx
        .select({ id: pembayaranRekonsiliasi.id })
        .from(pembayaranRekonsiliasi)
        .where(
          and(
            eq(pembayaranRekonsiliasi.pembayaranId, pembayaranId),
            eq(pembayaranRekonsiliasi.status, 'perlu_rekonsiliasi')
          )
        )
        .limit(1);
      if (legacy[0]) throw new Error('PAYMENT_LEGACY_REKONSILIASI_REQUIRED');

      const allocations = await tx
        .select({
          id: pembayaranAlokasi.id,
          tagihanId: pembayaranAlokasi.tagihanId,
          nominal: pembayaranAlokasi.nominal,
        })
        .from(pembayaranAlokasi)
        .where(eq(pembayaranAlokasi.pembayaranId, pembayaranId));
      const creditRows = await tx
        .select({ tipe: kreditLedger.tipe, mutasi: kreditLedger.mutasi })
        .from(kreditLedger)
        .where(eq(kreditLedger.pembayaranId, pembayaranId));

      if (allocations.length === 0 && creditRows.length === 0) {
        throw new Error('PAYMENT_ALLOCATION_MISSING');
      }

      if (allocations.length > 0) {
        await tx.insert(pembayaranAlokasiReversal).values(
          allocations.map((allocation) => ({
            pembayaranAlokasiId: allocation.id,
            pembayaranId: pembayaranId,
            tagihanId: allocation.tagihanId,
            nominal: allocation.nominal,
            alasan: payload.alasan,
            dibatalkanOleh: session.user.id,
          }))
        );
      }

      for (const allocation of allocations) {
        const invoiceRows = await tx
          .select({
            id: tagihan.id,
            nominal: tagihan.nominal,
            dibayar: tagihan.dibayar,
          })
          .from(tagihan)
          .where(eq(tagihan.id, allocation.tagihanId))
          .for('update')
          .limit(1);
        const invoice = invoiceRows[0];
        if (!invoice || invoice.dibayar < allocation.nominal) {
          throw new Error('PAYMENT_ALLOCATION_MISSING');
        }
        const paid = invoice.dibayar - allocation.nominal;
        const status =
          paid === 0n
            ? TagihanStatus.TERBIT
            : paid >= invoice.nominal
              ? TagihanStatus.LUNAS
              : TagihanStatus.SEBAGIAN;
        await tx
          .update(tagihan)
          .set({ dibayar: paid, status, updatedAt: new Date() })
          .where(eq(tagihan.id, invoice.id));
      }

      const creditBalance = creditRows.reduce((sum, entry) => sum + entry.mutasi, 0n);
      if (creditBalance < 0n) throw new Error('Saldo kredit pembayaran tidak konsisten.');
      if (creditBalance > 0n) {
        await tx.insert(kreditLedger).values({
          pelangganId: payment.pelangganId,
          pembayaranId: pembayaranId,
          tipe: 'pembatalan_penerimaan',
          mutasi: -creditBalance,
          idempotencyKey: `pembayaran:${pembayaranId}:pembatalan-kredit`,
          catatan: `Pembalikan kredit karena pembatalan pembayaran: ${payload.alasan}`,
        });
      }

      await tx
        .update(pembayaran)
        .set({
          dibatalkanPada: new Date(),
          dibatalkanOleh: session.user.id,
          status: StatusPembayaran.DIBATALKAN,
          alasanPembatalan: payload.alasan,
          updatedAt: new Date(),
        })
        .where(eq(pembayaran.id, pembayaranId));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'PEMBAYARAN_CANCEL_APPROVE',
        entitas: 'pembayaran',
        entitasId: pembayaranId,
        dataLama: {
          nominal: payment.nominal.toString(),
          tagihanId: payment.tagihanId,
          metode: payment.metode,
        },
        dataBaru: {
          alasan: payload.alasan,
          alokasiDibalik: allocations.map((allocation) => ({
            tagihanId: allocation.tagihanId,
            nominal: allocation.nominal.toString(),
          })),
          kreditDibalik: creditBalance.toString(),
          setoranDraftDilepas: detachedSetoran
            ? {
                id: detachedSetoran.setoranId,
                nomorSetoran: detachedSetoran.nomorSetoran,
                totalNominalSisa: detachedSetoran.totalNominalSisa.toString(),
              }
            : null,
          disetujuiOleh: session.user.id,
        },
      });

      // Update the approval request status
      await tx
        .update(permintaanPersetujuan)
        .set({
          status: PermintaanPersetujuanStatus.DISETUJUI,
          diputuskanOleh: session.user.id,
          diputuskanPada: new Date(),
        })
        .where(eq(permintaanPersetujuan.id, request.id));
    });

    revalidatePath('/pembayaran');
    revalidatePath('/tagihan');
    revalidatePath('/setoran');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (error) {
    if (
      error instanceof Error &&
      [
        'PAYMENT_LEGACY_REKONSILIASI_REQUIRED',
        'PAYMENT_ALLOCATION_MISSING',
        'PAYMENT_SETORAN_REKONSILIASI_REQUIRED',
      ].includes(error.message)
    ) {
      return { error: getErrorMessage(error) };
    }
    return {
      error:
        error instanceof Error && /tidak ditemukan|sudah dibatalkan/i.test(error.message)
          ? error.message
          : getErrorMessage(error),
    };
  }
}

export async function rejectPembayaranCancel(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PEMBAYARAN_SETUJUI_BATAL)) {
    return { error: 'Tidak berhak menolak pembatalan' };
  }

  const alasan = formData.get('alasan');
  if (typeof alasan !== 'string' || alasan.trim().length < 5 || alasan.trim().length > 1000) {
    return { error: 'Alasan penolakan wajib diisi (5–1.000 karakter).' };
  }

  // Find the pending approval request
  const requestRows = await db
    .select()
    .from(permintaanPersetujuan)
    .where(
      and(
        eq(permintaanPersetujuan.jenis, 'PEMBAYARAN_BATAL'),
        eq(permintaanPersetujuan.status, PermintaanPersetujuanStatus.MENUNGGU),
        sql`${permintaanPersetujuan.payload}::jsonb ->> 'pembayaranId' = ${id}`
      )
    )
    .limit(1);

  const request = requestRows[0];
  if (!request) {
    return { error: 'Permintaan pembatalan tidak ditemukan atau sudah diproses.' };
  }
  if (request.diajukanOleh === session.user.id) {
    return { error: 'Pengaju permintaan tidak boleh memutuskan permintaannya sendiri.' };
  }

  try {
    await db.transaction(async (tx) => {
      const [lockedRequest] = await tx
        .select()
        .from(permintaanPersetujuan)
        .where(
          and(
            eq(permintaanPersetujuan.id, request.id),
            eq(permintaanPersetujuan.status, PermintaanPersetujuanStatus.MENUNGGU)
          )
        )
        .for('update')
        .limit(1);
      if (!lockedRequest) {
        throw new Error('Permintaan pembatalan sudah diproses oleh pengguna lain.');
      }
      if (lockedRequest.diajukanOleh === session.user.id) {
        throw new Error('Pengaju permintaan tidak boleh memutuskan permintaannya sendiri.');
      }

      await tx
        .update(permintaanPersetujuan)
        .set({
          status: PermintaanPersetujuanStatus.DITOLAK,
          diputuskanOleh: session.user.id,
          diputuskanPada: new Date(),
          alasan: alasan.trim(),
        })
        .where(
          and(
            eq(permintaanPersetujuan.id, request.id),
            eq(permintaanPersetujuan.status, PermintaanPersetujuanStatus.MENUNGGU)
          )
        );

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'PEMBAYARAN_CANCEL_REJECT',
        entitas: 'permintaan_persetujuan',
        entitasId: request.id,
        dataLama: { status: PermintaanPersetujuanStatus.MENUNGGU },
        dataBaru: {
          status: PermintaanPersetujuanStatus.DITOLAK,
          alasan: alasan.trim(),
        },
      });
    });

    revalidatePath('/pembayaran');
    return { success: true };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'Gagal menolak pembatalan',
    };
  }
}

export async function listPembayaranAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  metode?: string;
  pelangganId?: string;
}) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PEMBAYARAN_BACA)) {
    return { error: 'Tidak berhak mengakses pembayaran.' };
  }

  const isFieldOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFieldOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFieldOfficer && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  const parsedParams = listPembayaranSchema.safeParse(params);
  if (!parsedParams.success) {
    return { error: 'Filter pembayaran tidak valid.' };
  }

  return listPembayaran({
    ...parsedParams.data,
    wilayahId,
  });
}

export async function getPembayaranDetailAction(id: string) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PEMBAYARAN_BACA)) {
    return null;
  }

  const isFieldOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFieldOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFieldOfficer && !wilayahId) {
    return null;
  }

  return getPembayaranDetail(id, wilayahId);
}

export async function listActivePelangganAction() {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PEMBAYARAN_CATAT)) {
    return { error: 'Tidak berhak mencatat pembayaran.' };
  }

  const isFieldOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFieldOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFieldOfficer && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  const result = await db
    .select({
      id: pelanggan.id,
      nama: pelanggan.nama,
      nomorPelanggan: pelanggan.nomorPelanggan,
    })
    .from(pelanggan)
    .where(
      wilayahId
        ? and(eq(pelanggan.status, PelangganStatus.AKTIF), eq(pelanggan.wilayahId, wilayahId))
        : eq(pelanggan.status, PelangganStatus.AKTIF)
    )
    .orderBy(pelanggan.nama);

  return result;
}

export async function listOpenTagihanAction(pelangganId: string) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PEMBAYARAN_CATAT)) {
    return { error: 'Tidak berhak mencatat pembayaran.' };
  }

  const pelangganIdResult = z.string().uuid().safeParse(pelangganId);
  if (!pelangganIdResult.success) {
    return { error: 'ID pelanggan tidak valid.' };
  }

  const isFieldOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFieldOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFieldOfficer && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  const result = await db
    .select({
      id: tagihan.id,
      nomorTagihan: tagihan.nomorTagihan,
      periode: tagihan.periode,
      nominal: tagihan.nominal,
      dibayar: tagihan.dibayar,
      jatuhTempo: tagihan.jatuhTempo,
      status: tagihan.status,
    })
    .from(tagihan)
    .innerJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
    .where(
      and(
        eq(tagihan.pelangganId, pelangganIdResult.data),
        inArray(tagihan.status, [TagihanStatus.TERBIT, TagihanStatus.SEBAGIAN]),
        wilayahId ? eq(pelanggan.wilayahId, wilayahId) : undefined
      )
    )
    .orderBy(tagihan.jatuhTempo);

  return result;
}
