import { SetoranStatus } from '@/lib/domain';

export interface SetoranReconciliation {
  selisih: bigint;
  hasDifference: boolean;
  verifiedStatus: SetoranStatus.DITERIMA | SetoranStatus.SELISIH;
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
    verifiedStatus: hasDifference ? SetoranStatus.SELISIH : SetoranStatus.DITERIMA,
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
