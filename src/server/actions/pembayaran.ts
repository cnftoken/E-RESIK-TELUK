'use server';

import { and, eq, or, sql, gte, lt, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/db';
import {
  kreditLedger,
  nomorUrut,
  pembayaran,
  pembayaranAlokasi,
  pembayaranAlokasiReversal,
  pembayaranRekonsiliasi,
  pelanggan,
  tagihan,
  setoran,
  setoranPembayaran,
} from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import {
  PembayaranMetode,
  PelangganStatus,
  Permission,
  SetoranStatus,
  StatusPembayaran,
  TagihanStatus,
  UserRole,
} from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { withAudit } from '@/server/services/audit';
import { allocatePaymentFifo } from '@/server/services/payment-allocation';

const createPembayaranSchema = z.object({
  pelangganId: z.string().uuid(),
  nominal: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  metode: z.nativeEnum(PembayaranMetode),
  referensi: z.string().trim().max(100).optional().nullable(),
  idempotencyKey: z.string().trim().min(16).max(100),
  dicatatPada: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
});

function periodeWib(value: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(value);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  if (!year || !month) throw new Error('Tanggal pembayaran tidak valid.');
  return `${year}-${month}`;
}

function tanggalWib(value: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  if (!year || !month || !day) throw new Error('Tanggal pembayaran tidak valid.');
  return `${year}-${month}-${day}`;
}

function nomorPembayaranWib(tanggal: Date, sequence: number): string {
  const year = periodeWib(tanggal).slice(0, 4);
  return `KW-${year}-${String(sequence).padStart(6, '0')}`;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message === 'PAYMENT_LEGACY_RECONCILIATION_REQUIRED') {
    return 'Pembayaran historis belum direkonsiliasi. Pembatalan ditolak untuk melindungi saldo tagihan.';
  }
  if (error instanceof Error && error.message === 'PAYMENT_SETORAN_RECONCILIATION_REQUIRED') {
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
    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${idempotencyKey}, 0))`);
      const existing = await tx
        .select({ id: pembayaran.id, nomorPembayaran: pembayaran.nomorPembayaran })
        .from(pembayaran)
        .where(eq(pembayaran.idempotencyKey, idempotencyKey))
        .limit(1);
      if (existing[0]) return { id: existing[0].id, nomorKuitansi: existing[0].nomorPembayaran };

      const customer = await tx
        .select({ id: pelanggan.id, nama: pelanggan.nama })
        .from(pelanggan)
        .where(and(eq(pelanggan.id, pelangganId), eq(pelanggan.status, PelangganStatus.AKTIF)))
        .for('update')
        .limit(1);
      if (!customer[0]) throw new Error('Pelanggan tidak ditemukan atau tidak aktif.');

      const openInvoices = await tx
        .select({
          id: tagihan.id,
          nomorTagihan: tagihan.nomorTagihan,
          nominal: tagihan.nominal,
          dibayar: tagihan.dibayar,
          status: tagihan.status,
          jatuhTempo: tagihan.jatuhTempo,
        })
        .from(tagihan)
        .where(
          and(
            eq(tagihan.pelangganId, pelangganId),
            or(eq(tagihan.status, TagihanStatus.TERBIT), eq(tagihan.status, TagihanStatus.SEBAGIAN))
          )
        )
        .orderBy(tagihan.jatuhTempo, tagihan.periode)
        .for('update');

      const allocationResult = allocatePaymentFifo(
        openInvoices.map((invoice) => ({
          tagihanId: invoice.id,
          nominal: invoice.nominal,
          dibayar: invoice.dibayar,
        })),
        BigInt(nominal)
      );
      const invoiceById = new Map(openInvoices.map((invoice) => [invoice.id, invoice]));
      const allocations = allocationResult.allocations.map((allocation) => {
        const invoice = invoiceById.get(allocation.tagihanId);
        if (!invoice) throw new Error('Tagihan alokasi tidak ditemukan.');
        const dibayar = invoice.dibayar + allocation.nominal;
        return {
          tagihanId: allocation.tagihanId,
          nominal: allocation.nominal,
          dibayar,
          status: dibayar >= invoice.nominal ? TagihanStatus.LUNAS : TagihanStatus.SEBAGIAN,
        };
      });
      const remaining = allocationResult.kredit;

      const paymentDate = new Date(`${dicatatPada}:00+07:00`);
      if (Number.isNaN(paymentDate.getTime())) throw new Error('Tanggal pembayaran tidak valid.');
      const periodWib = periodeWib(paymentDate);
      const period = periodWib.slice(0, 4);
      const sequenceRows = await tx
        .insert(nomorUrut)
        .values({ prefix: 'KW', periode: period, lastNumber: 1 })
        .onConflictDoUpdate({
          target: [nomorUrut.prefix, nomorUrut.periode],
          set: { lastNumber: sql`${nomorUrut.lastNumber} + 1` },
        })
        .returning({ lastNumber: nomorUrut.lastNumber });
      const sequence = sequenceRows[0]?.lastNumber ?? 1;
      const nomorKuitansi = nomorPembayaranWib(paymentDate, sequence);

      const paymentRows = await tx
        .insert(pembayaran)
        .values({
          nomorPembayaran: nomorKuitansi,
          tagihanId: allocations[0]?.tagihanId ?? null,
          pelangganId,
          nominal: BigInt(nominal),
          metode,
          referensi: referensi || null,
          idempotencyKey,
          dicatatOleh: session.user.id,
          dicatatPada: paymentDate,
        })
        .returning({ id: pembayaran.id });
      const newPaymentId = paymentRows[0].id;

      if (allocations.length > 0) {
        await tx.insert(pembayaranAlokasi).values(
          allocations.map((allocation) => ({
            pembayaranId: newPaymentId,
            tagihanId: allocation.tagihanId,
            nominal: allocation.nominal,
          }))
        );
        for (const allocation of allocations) {
          await tx
            .update(tagihan)
            .set({
              dibayar: allocation.dibayar,
              status: allocation.status,
              updatedAt: new Date(),
            })
            .where(eq(tagihan.id, allocation.tagihanId));
        }
      }

      if (remaining > 0n) {
        await tx.insert(kreditLedger).values({
          pelangganId,
          pembayaranId: newPaymentId,
          tipe: 'penerimaan',
          mutasi: remaining,
          idempotencyKey: `pembayaran:${newPaymentId}:kredit`,
          catatan: 'Kelebihan pembayaran; saldo kredit pelanggan.',
        });
      }

      if (metode === PembayaranMetode.TUNAI && session.user.role === UserRole.SEKSI_IURAN) {
        const dateKey = tanggalWib(paymentDate);
        const dayStart = new Date(`${dateKey}T00:00:00+07:00`);
        const nextDayStart = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${`setoran:${session.user.id}:${dateKey}`}, 0))`
        );

        const activeDepositRows = await tx
          .select({ id: setoran.id })
          .from(setoran)
          .where(
            and(
              eq(setoran.petugasId, session.user.id),
              eq(setoran.status, SetoranStatus.DIAJUKAN),
              isNull(setoran.totalDisetor),
              gte(setoran.disetorPada, dayStart),
              lt(setoran.disetorPada, nextDayStart)
            )
          )
          .for('update')
          .limit(1);

        let depositId = activeDepositRows[0]?.id;
        if (!depositId) {
          const [depositSequence] = await tx
            .insert(nomorUrut)
            .values({ prefix: 'STR', periode: periodWib, lastNumber: 1 })
            .onConflictDoUpdate({
              target: [nomorUrut.prefix, nomorUrut.periode],
              set: { lastNumber: sql`${nomorUrut.lastNumber} + 1` },
            })
            .returning({ lastNumber: nomorUrut.lastNumber });
          if (!depositSequence) throw new Error('Nomor setoran tidak dapat dibuat.');
          const nomorSetoran = `STR-${periodWib.replace('-', '')}-${String(depositSequence.lastNumber).padStart(6, '0')}`;
          const [createdDeposit] = await tx
            .insert(setoran)
            .values({
              nomorSetoran,
              petugasId: session.user.id,
              periode: periodWib,
              totalNominal: 0n,
              totalDisetor: null,
              status: SetoranStatus.DIAJUKAN,
              disetorPada: paymentDate,
              catatan: 'Setoran tunai harian dibuat otomatis dari pembayaran petugas.',
            })
            .returning({ id: setoran.id });
          if (!createdDeposit) throw new Error('Setoran harian tidak dapat dibuat.');
          depositId = createdDeposit.id;
        }

        await tx.insert(setoranPembayaran).values({
          setoranId: depositId,
          pembayaranId: newPaymentId,
          nominal: BigInt(nominal),
        });
        await tx
          .update(setoran)
          .set({
            totalNominal: sql`${setoran.totalNominal} + ${BigInt(nominal)}`,
            updatedAt: new Date(),
          })
          .where(eq(setoran.id, depositId));
      }

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'PEMBAYARAN_CREATE',
        entitas: 'pembayaran',
        entitasId: newPaymentId,
        dataBaru: {
          nomorKuitansi,
          pelangganId,
          pelangganNama: customer[0].nama,
          nominal,
          metode,
          referensi,
          dicatatPada: paymentDate.toISOString(),
          alokasi: allocations.map((allocation) => ({
            tagihanId: allocation.tagihanId,
            nominal: allocation.nominal.toString(),
          })),
          kredit: remaining.toString(),
        },
      });

      return { id: newPaymentId, nomorKuitansi };
    });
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
  if (!session?.user || !userHasPermission(session.user, Permission.PEMBAYARAN_BATALKAN)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const alasan = formData.get('alasan');
  if (typeof alasan !== 'string' || alasan.trim().length < 5 || alasan.trim().length > 1000) {
    return { error: 'Alasan pembatalan wajib diisi (5–1.000 karakter).' };
  }

  try {
    await db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(pembayaran)
        .where(eq(pembayaran.id, id))
        .for('update')
        .limit(1);
      const payment = rows[0];
      if (!payment) throw new Error('Pembayaran tidak ditemukan.');
      if (payment.dibatalkanPada) throw new Error('Pembayaran sudah dibatalkan.');

      const depositLink = await tx
        .select({ setoranId: setoranPembayaran.setoranId })
        .from(setoranPembayaran)
        .where(eq(setoranPembayaran.pembayaranId, id))
        .limit(1);
      if (depositLink[0]) throw new Error('PAYMENT_SETORAN_RECONCILIATION_REQUIRED');

      const legacy = await tx
        .select({ id: pembayaranRekonsiliasi.id })
        .from(pembayaranRekonsiliasi)
        .where(
          and(
            eq(pembayaranRekonsiliasi.pembayaranId, id),
            eq(pembayaranRekonsiliasi.status, 'perlu_rekonsiliasi')
          )
        )
        .limit(1);
      if (legacy[0]) throw new Error('PAYMENT_LEGACY_RECONCILIATION_REQUIRED');

      const allocations = await tx
        .select({
          id: pembayaranAlokasi.id,
          tagihanId: pembayaranAlokasi.tagihanId,
          nominal: pembayaranAlokasi.nominal,
        })
        .from(pembayaranAlokasi)
        .where(eq(pembayaranAlokasi.pembayaranId, id));
      const creditRows = await tx
        .select({ tipe: kreditLedger.tipe, mutasi: kreditLedger.mutasi })
        .from(kreditLedger)
        .where(eq(kreditLedger.pembayaranId, id));

      if (allocations.length === 0 && creditRows.length === 0) {
        throw new Error('PAYMENT_ALLOCATION_MISSING');
      }

      if (allocations.length > 0) {
        await tx.insert(pembayaranAlokasiReversal).values(
          allocations.map((allocation) => ({
            pembayaranAlokasiId: allocation.id,
            pembayaranId: id,
            tagihanId: allocation.tagihanId,
            nominal: allocation.nominal,
            alasan: alasan.trim(),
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
          pembayaranId: id,
          tipe: 'pembatalan_penerimaan',
          mutasi: -creditBalance,
          idempotencyKey: `pembayaran:${id}:pembatalan-kredit`,
          catatan: `Pembalikan kredit karena pembatalan pembayaran: ${alasan.trim()}`,
        });
      }

      await tx
        .update(pembayaran)
        .set({
          dibatalkanPada: new Date(),
          dibatalkanOleh: session.user.id,
          status: StatusPembayaran.DIBATALKAN,
          alasanPembatalan: alasan.trim(),
          updatedAt: new Date(),
        })
        .where(eq(pembayaran.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'PEMBAYARAN_CANCEL',
        entitas: 'pembayaran',
        entitasId: id,
        dataLama: {
          nominal: payment.nominal.toString(),
          tagihanId: payment.tagihanId,
          metode: payment.metode,
        },
        dataBaru: {
          alasan: alasan.trim(),
          alokasiDibalik: allocations.map((allocation) => ({
            tagihanId: allocation.tagihanId,
            nominal: allocation.nominal.toString(),
          })),
          kreditDibalik: creditBalance.toString(),
        },
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      [
        'PAYMENT_LEGACY_RECONCILIATION_REQUIRED',
        'PAYMENT_ALLOCATION_MISSING',
        'PAYMENT_SETORAN_RECONCILIATION_REQUIRED',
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

  revalidatePath('/pembayaran');
  revalidatePath('/tagihan');
  revalidatePath('/dashboard');
  return { success: true };
}
