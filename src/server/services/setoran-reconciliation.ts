import { PembayaranMetode, SetoranStatus } from '@/lib/domain';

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
