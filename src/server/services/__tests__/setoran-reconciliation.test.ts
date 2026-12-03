import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Permission, SetoranStatus, UserRole, hasPermission } from '@/lib/domain';
import {
  areSetoranPaymentsConsistent,
  detachPaymentFromDraftSetoran,
  hasValidDiscrepancyReason,
  reconcileSetoran,
} from '@/server/services/setoran-reconciliation';

const auditMocks = vi.hoisted(() => ({ withAudit: vi.fn() }));

vi.mock('@/db', () => ({ db: { transaction: vi.fn() } }));
vi.mock('@/server/services/audit', () => ({ withAudit: auditMocks.withAudit }));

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

describe('draft setoran payment detachment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auditMocks.withAudit.mockResolvedValue(undefined);
  });

  function createExecutor(
    deposit: Record<string, unknown> | null,
    depositPaymentNominals: bigint[] = [50000n]
  ) {
    const linkQuery = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi
        .fn()
        .mockResolvedValue([{ id: 'link-id', setoranId: 'deposit-id', nominal: 50000n }]),
    };
    const depositQuery = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      for: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue(deposit ? [deposit] : []),
    };
    const paymentsQuery = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      then: (resolve: (rows: Array<{ nominal: bigint }>) => unknown) =>
        Promise.resolve(depositPaymentNominals.map((nominal) => ({ nominal }))).then(resolve),
    };
    const deleteWhere = vi.fn().mockResolvedValue(undefined);
    const deleteMock = vi.fn().mockReturnValue({ where: deleteWhere });
    const updateWhere = vi.fn().mockResolvedValue(undefined);
    const updateSet = vi.fn().mockReturnValue({ where: updateWhere });
    const updateMock = vi.fn().mockReturnValue({ set: updateSet });
    const tx = {
      select: vi
        .fn()
        .mockReturnValueOnce(linkQuery)
        .mockReturnValueOnce(depositQuery)
        .mockReturnValueOnce(paymentsQuery),
      delete: deleteMock,
      update: updateMock,
    };
    return { tx, deleteMock, deleteWhere, updateMock, updateSet, updateWhere };
  }

  it('reduces the draft deposit and records an audit event when other payments remain', async () => {
    const executor = createExecutor(
      {
        id: 'deposit-id',
        nomorSetoran: 'STR-202612-000001',
        totalNominal: 150000n,
        totalDisetor: null,
        status: SetoranStatus.DIAJUKAN,
      },
      [50000n, 100000n]
    );

    await expect(
      detachPaymentFromDraftSetoran(executor.tx as never, {
        pembayaranId: 'payment-id',
        nominal: 50000n,
        userId: 'ketua-id',
        alasan: 'Pembayaran salah catat.',
      })
    ).resolves.toEqual({
      setoranId: 'deposit-id',
      nomorSetoran: 'STR-202612-000001',
      totalNominalSisa: 100000n,
    });

    expect(executor.deleteMock).toHaveBeenCalledTimes(2);
    expect(executor.updateSet).toHaveBeenCalledWith({
      totalNominal: 100000n,
      updatedAt: expect.any(Date),
    });
    expect(auditMocks.withAudit).toHaveBeenCalledWith(
      executor.tx,
      expect.objectContaining({
        aksi: 'SETORAN_DRAFT_PEMBAYARAN_DILEPAS',
        entitasId: 'deposit-id',
      })
    );
  });

  it('removes an empty draft deposit after its last payment is detached', async () => {
    const executor = createExecutor({
      id: 'deposit-id',
      nomorSetoran: 'STR-202612-000001',
      totalNominal: 50000n,
      totalDisetor: null,
      status: SetoranStatus.DIAJUKAN,
    });

    await detachPaymentFromDraftSetoran(executor.tx as never, {
      pembayaranId: 'payment-id',
      nominal: 50000n,
      userId: 'ketua-id',
      alasan: 'Pembayaran salah catat.',
    });

    expect(executor.deleteMock).toHaveBeenCalledTimes(3);
    expect(executor.updateMock).not.toHaveBeenCalled();
  });

  it('does not detach a payment from a submitted or verified deposit', async () => {
    const executor = createExecutor({
      id: 'deposit-id',
      nomorSetoran: 'STR-202612-000001',
      totalNominal: 50000n,
      totalDisetor: 50000n,
      status: SetoranStatus.DIVERIFIKASI,
    });

    await expect(
      detachPaymentFromDraftSetoran(executor.tx as never, {
        pembayaranId: 'payment-id',
        nominal: 50000n,
        userId: 'ketua-id',
        alasan: 'Pembayaran salah catat.',
      })
    ).rejects.toThrow('PAYMENT_SETORAN_REKONSILIASI_REQUIRED');

    expect(executor.deleteMock).not.toHaveBeenCalled();
    expect(executor.updateMock).not.toHaveBeenCalled();
  });
});
