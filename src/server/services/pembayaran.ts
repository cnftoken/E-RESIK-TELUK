import { and, eq, gte, isNull, lt, or, sql } from 'drizzle-orm';

import { db } from '@/db';
import {
  kreditLedger,
  nomorUrut,
  pembayaran,
  pembayaranAlokasi,
  pelanggan,
  setoran,
  setoranPembayaran,
  tagihan,
} from '@/db/schema';
import { PembayaranMetode, PelangganStatus, SetoranStatus, TagihanStatus } from '@/lib/domain';
import { periodeWib, tanggalWib } from '@/lib/wib';

import { withAudit } from './audit';
import { allocatePaymentFifo } from './payment-allocation';

export interface RecordPaymentInput {
  pelangganId: string;
  nominal: bigint;
  metode: PembayaranMetode;
  referensi: string | null;
  idempotencyKey: string;
  dicatatPada: Date;
  dicatatOleh: string;
  isFieldOfficer: boolean;
}

export interface RecordPaymentResult {
  id: string;
  nomorKuitansi: string;
}

type PaymentExecutor = Parameters<Parameters<typeof db.transaction>[0]>[0];

function nomorPembayaranWib(tanggal: Date, sequence: number): string {
  const year = periodeWib(tanggal).slice(0, 4);
  return `KW-${year}-${String(sequence).padStart(6, '0')}`;
}

async function nextSequence(tx: PaymentExecutor, prefix: string, periode: string): Promise<number> {
  const rows = await tx
    .insert(nomorUrut)
    .values({ prefix, periode, lastNumber: 1 })
    .onConflictDoUpdate({
      target: [nomorUrut.prefix, nomorUrut.periode],
      set: { lastNumber: sql`${nomorUrut.lastNumber} + 1` },
    })
    .returning({ lastNumber: nomorUrut.lastNumber });
  return rows[0]?.lastNumber ?? 1;
}

export async function recordPayment(
  tx: PaymentExecutor,
  input: RecordPaymentInput
): Promise<RecordPaymentResult> {
  const { pelangganId, nominal, metode, referensi, idempotencyKey, dicatatPada } = input;

  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${idempotencyKey}, 0))`);
  const existing = await tx
    .select({ id: pembayaran.id, nomorPembayaran: pembayaran.nomorPembayaran })
    .from(pembayaran)
    .where(eq(pembayaran.idempotencyKey, idempotencyKey))
    .limit(1);
  if (existing[0]) {
    return { id: existing[0].id, nomorKuitansi: existing[0].nomorPembayaran };
  }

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
    nominal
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

  const periodWib = periodeWib(dicatatPada);
  const period = periodWib.slice(0, 4);
  const sequence = await nextSequence(tx, 'KW', period);
  const nomorKuitansi = nomorPembayaranWib(dicatatPada, sequence);

  const paymentRows = await tx
    .insert(pembayaran)
    .values({
      nomorPembayaran: nomorKuitansi,
      tagihanId: allocations[0]?.tagihanId ?? null,
      pelangganId,
      nominal,
      metode,
      referensi,
      idempotencyKey,
      dicatatOleh: input.dicatatOleh,
      dicatatPada,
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
        .set({ dibayar: allocation.dibayar, status: allocation.status, updatedAt: new Date() })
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

  if (metode === PembayaranMetode.TUNAI && input.isFieldOfficer) {
    const dateKey = tanggalWib(dicatatPada);
    const dayStart = new Date(`${dateKey}T00:00:00+07:00`);
    const nextDayStart = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${`setoran:${input.dicatatOleh}:${dateKey}`}, 0))`
    );

    const activeDepositRows = await tx
      .select({ id: setoran.id })
      .from(setoran)
      .where(
        and(
          eq(setoran.petugasId, input.dicatatOleh),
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
      const depositSequence = await nextSequence(tx, 'STR', periodWib);
      const nomorSetoran = `STR-${periodWib.replace('-', '')}-${String(depositSequence).padStart(6, '0')}`;
      const createdDeposit = await tx
        .insert(setoran)
        .values({
          nomorSetoran,
          petugasId: input.dicatatOleh,
          periode: periodWib,
          totalNominal: 0n,
          totalDisetor: null,
          status: SetoranStatus.DIAJUKAN,
          disetorPada: dicatatPada,
          catatan: 'Setoran tunai harian dibuat otomatis dari pembayaran petugas.',
        })
        .returning({ id: setoran.id });
      if (!createdDeposit[0]) throw new Error('Setoran harian tidak dapat dibuat.');
      depositId = createdDeposit[0].id;
    }

    await tx.insert(setoranPembayaran).values({
      setoranId: depositId,
      pembayaranId: newPaymentId,
      nominal,
    });
    await tx
      .update(setoran)
      .set({ totalNominal: sql`${setoran.totalNominal} + ${nominal}`, updatedAt: new Date() })
      .where(eq(setoran.id, depositId));
  }

  await withAudit(tx, {
    userId: input.dicatatOleh,
    aksi: 'PEMBAYARAN_CREATE',
    entitas: 'pembayaran',
    entitasId: newPaymentId,
    dataBaru: {
      nomorKuitansi,
      pelangganId,
      pelangganNama: customer[0].nama,
      nominal: nominal.toString(),
      metode,
      referensi,
      dicatatPada: dicatatPada.toISOString(),
      alokasi: allocations.map((allocation) => ({
        tagihanId: allocation.tagihanId,
        nominal: allocation.nominal.toString(),
      })),
      kredit: remaining.toString(),
    },
  });

  return { id: newPaymentId, nomorKuitansi };
}
