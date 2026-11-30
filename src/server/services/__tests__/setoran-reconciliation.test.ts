import { describe, expect, it } from 'vitest';

import { Permission, SetoranStatus, UserRole, hasPermission } from '@/lib/domain';
import {
  areSetoranPaymentsConsistent,
  hasValidDiscrepancyReason,
  reconcileSetoran,
} from '@/server/services/setoran-reconciliation';

describe('setoran reconciliation', () => {
  it('allows officers to create and read setoran but reserves verification for finance admins', () => {
    expect(hasPermission(UserRole.SEKSI_IURAN, Permission.SETORAN_AJUHKAN)).toBe(true);
    expect(hasPermission(UserRole.SEKSI_IURAN, Permission.SETORAN_VERIFIKASI)).toBe(false);
    expect(hasPermission(UserRole.BENDAHARA, Permission.SETORAN_VERIFIKASI)).toBe(true);
    expect(hasPermission(UserRole.BENDAHARA, Permission.SETORAN_AJUHKAN)).toBe(false);
  });

  it('accepts an exact cash match', () => {
    const result = reconcileSetoran(125000n, 125000n);

    expect(result.selisih).toBe(0n);
    expect(result.hasDifference).toBe(false);
    expect(result.verifiedStatus).toBe(SetoranStatus.DIVERIFIKASI);
    expect(result.requiresReason).toBe(false);
    expect(hasValidDiscrepancyReason(125000n, 125000n, null)).toBe(true);
  });

  it('marks a short deposit as discrepancy and requires a reason', () => {
    const result = reconcileSetoran(125000n, 100000n);

    expect(result.selisih).toBe(-25000n);
    expect(result.hasDifference).toBe(true);
    expect(result.verifiedStatus).toBe(SetoranStatus.SELISIH);
    expect(result.requiresReason).toBe(true);
    expect(hasValidDiscrepancyReason(125000n, 100000n, 'Kurang Rp25.000')).toBe(true);
    expect(hasValidDiscrepancyReason(125000n, 100000n, '   ')).toBe(false);
  });

  it('marks an excess deposit as discrepancy', () => {
    const result = reconcileSetoran(100000n, 110000n);

    expect(result.selisih).toBe(10000n);
    expect(result.verifiedStatus).toBe(SetoranStatus.SELISIH);
  });

  it('accepts only matching, active cash payments owned by the depositing officer', () => {
    const validPayment = {
      detailNominal: 50000n,
      paymentNominal: 50000n,
      metode: 'tunai',
      dibatalkanPada: null,
      dicatatOleh: 'officer-1',
    };

    expect(areSetoranPaymentsConsistent(50000n, 'officer-1', [validPayment])).toBe(true);
    expect(areSetoranPaymentsConsistent(50000n, 'officer-2', [validPayment])).toBe(false);
    expect(
      areSetoranPaymentsConsistent(50000n, 'officer-1', [{ ...validPayment, metode: 'transfer' }])
    ).toBe(false);
    expect(
      areSetoranPaymentsConsistent(50000n, 'officer-1', [
        { ...validPayment, dibatalkanPada: new Date() },
      ])
    ).toBe(false);
    expect(
      areSetoranPaymentsConsistent(50000n, 'officer-1', [
        { ...validPayment, paymentNominal: 40000n },
      ])
    ).toBe(false);
    expect(areSetoranPaymentsConsistent(50000n, 'officer-1', [])).toBe(false);
    expect(areSetoranPaymentsConsistent(60000n, 'officer-1', [validPayment])).toBe(false);
  });

  it('rejects negative amounts', () => {
    expect(() => reconcileSetoran(-1n, 0n)).toThrow('Nominal setoran tidak boleh negatif');
    expect(() => reconcileSetoran(0n, -1n)).toThrow('Nominal setoran tidak boleh negatif');
  });
});
