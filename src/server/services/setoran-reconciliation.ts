import { eq } from 'drizzle-orm';

import { db } from '@/db';
import { setoran, setoranDetail, setoranPembayaran } from '@/db/schema';
import { PembayaranMetode, SetoranStatus } from '@/lib/domain';

import { withAudit } from './audit';

type SetoranExecutor = Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface SetoranReconciliation {
  selisih: bigint;
  hasDifference: boolean;
  verifiedStatus: SetoranStatus.DIVERIFIKASI | SetoranStatus.SELISIH;
  requiresReason: boolean;
}

export function reconcileSetoran(
  totalTercatat: bigint,
  totalDisetor: bigint
): SetoranReconciliation {
  if (totalTercatat < 0n || totalDisetor < 0n) {
    throw new Error('Nominal setoran tidak boleh negatif');
  }

  const selisih = totalDisetor - totalTercatat;
  const hasDifference = selisih !== 0n;

  return {
    selisih,
    hasDifference,
    verifiedStatus: hasDifference ? SetoranStatus.SELISIH : SetoranStatus.DIVERIFIKASI,
    requiresReason: hasDifference,
  };
}

export function hasValidDiscrepancyReason(
  totalTercatat: bigint,
  totalDisetor: bigint,
  reason: string | null | undefined
): boolean {
  return totalTercatat === totalDisetor || Boolean(reason?.trim());
}

export interface SetoranPaymentSnapshot {
  detailNominal: bigint;
  paymentNominal: bigint;
  metode: string;
  dibatalkanPada: Date | null;
  dicatatOleh: string;
}

export function areSetoranPaymentsConsistent(
  totalNominal: bigint,
  petugasId: string,
  payments: SetoranPaymentSnapshot[]
): boolean {
  if (payments.length === 0) return false;

  const totalDetail = payments.reduce((sum, payment) => sum + payment.detailNominal, 0n);
  return (
    totalDetail === totalNominal &&
    payments.every(
      (payment) =>
        payment.detailNominal === payment.paymentNominal &&
        payment.metode === PembayaranMetode.TUNAI &&
        payment.dibatalkanPada === null &&
        payment.dicatatOleh === petugasId
    )
  );
}

export async function detachPaymentFromDraftSetoran(
  tx: SetoranExecutor,
  input: { pembayaranId: string; nominal: bigint; userId: string; alasan: string }
): Promise<{ setoranId: string; nomorSetoran: string; totalNominalSisa: bigint } | null> {
  const [link] = await tx
    .select({
      id: setoranPembayaran.id,
      setoranId: setoranPembayaran.setoranId,
      nominal: setoranPembayaran.nominal,
    })
    .from(setoranPembayaran)
    .where(eq(setoranPembayaran.pembayaranId, input.pembayaranId))
    .limit(1);

  if (!link) return null;

  const [deposit] = await tx
    .select({
      id: setoran.id,
      nomorSetoran: setoran.nomorSetoran,
      totalNominal: setoran.totalNominal,
      totalDisetor: setoran.totalDisetor,
      status: setoran.status,
    })
    .from(setoran)
    .where(eq(setoran.id, link.setoranId))
    .for('update')
    .limit(1);

  if (!deposit) throw new Error('Setoran pembayaran tidak ditemukan.');
  if (deposit.status !== SetoranStatus.DIAJUKAN || deposit.totalDisetor !== null) {
    throw new Error('PAYMENT_SETORAN_REKONSILIASI_REQUIRED');
  }
  const depositPayments = await tx
    .select({ nominal: setoranPembayaran.nominal })
    .from(setoranPembayaran)
    .where(eq(setoranPembayaran.setoranId, deposit.id));
  const linkedTotal = depositPayments.reduce((sum, payment) => sum + payment.nominal, 0n);
  if (link.nominal !== input.nominal || linkedTotal !== deposit.totalNominal) {
    throw new Error('Total setoran draft tidak konsisten dengan rincian pembayaran.');
  }

  const totalNominalSisa = deposit.totalNominal - input.nominal;
  await tx.delete(setoranPembayaran).where(eq(setoranPembayaran.id, link.id));
  await tx
    .delete(setoranDetail)
    .where(eq(setoranDetail.pembayaranId, input.pembayaranId));

  await withAudit(tx, {
    userId: input.userId,
    aksi: 'SETORAN_DRAFT_PEMBAYARAN_DILEPAS',
    entitas: 'setoran',
    entitasId: deposit.id,
    dataLama: {
      nomorSetoran: deposit.nomorSetoran,
      totalNominal: deposit.totalNominal.toString(),
      pembayaranId: input.pembayaranId,
    },
    dataBaru: {
      totalNominal: totalNominalSisa.toString(),
      pembayaranDilepas: input.pembayaranId,
      alasan: input.alasan,
    },
  });

  if (totalNominalSisa === 0n) {
    await tx.delete(setoran).where(eq(setoran.id, deposit.id));
  } else {
    await tx
      .update(setoran)
      .set({ totalNominal: totalNominalSisa, updatedAt: new Date() })
      .where(eq(setoran.id, deposit.id));
  }

  return {
    setoranId: deposit.id,
    nomorSetoran: deposit.nomorSetoran,
    totalNominalSisa,
  };
}
