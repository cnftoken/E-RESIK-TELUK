import { describe, expect, it } from 'vitest';

import { allocateCustomerCreditFifo } from '@/server/services/credit-allocation';

describe('allocateCustomerCreditFifo', () => {
  it('consumes the oldest credit against the oldest invoice first', () => {
    const result = allocateCustomerCreditFifo(
      [
        { tagihanId: 'invoice-old', nominal: 100n, dibayar: 25n },
        { tagihanId: 'invoice-new', nominal: 100n, dibayar: 0n },
      ],
      [
        { pembayaranId: 'credit-old', saldo: 50n },
        { pembayaranId: 'credit-new', saldo: 75n },
      ]
    );

    expect(result.allocations).toEqual([
      { pembayaranId: 'credit-old', tagihanId: 'invoice-old', nominal: 50n },
      { pembayaranId: 'credit-new', tagihanId: 'invoice-old', nominal: 25n },
      { pembayaranId: 'credit-new', tagihanId: 'invoice-new', nominal: 50n },
    ]);
    expect(result.invoiceBalances).toEqual([
      { tagihanId: 'invoice-old', dibayar: 100n },
      { tagihanId: 'invoice-new', dibayar: 50n },
    ]);
    expect(result.remainingCredits).toEqual([
      { pembayaranId: 'credit-old', saldo: 0n },
      { pembayaranId: 'credit-new', saldo: 0n },
    ]);
  });

  it('does not change invoices when there is no credit', () => {
    const result = allocateCustomerCreditFifo(
      [{ tagihanId: 'invoice', nominal: 100n, dibayar: 10n }],
      [{ pembayaranId: 'credit', saldo: 0n }]
    );
    expect(result.allocations).toEqual([]);
    expect(result.invoiceBalances).toEqual([]);
    expect(result.remainingCredits[0]?.saldo).toBe(0n);
  });

  it('preserves unused credit after all outstanding invoices are covered', () => {
    const result = allocateCustomerCreditFifo(
      [{ tagihanId: 'invoice', nominal: 100n, dibayar: 0n }],
      [{ pembayaranId: 'credit', saldo: 150n }]
    );
    expect(result.allocations).toEqual([
      { pembayaranId: 'credit', tagihanId: 'invoice', nominal: 100n },
    ]);
    expect(result.remainingCredits[0]?.saldo).toBe(50n);
  });

  it('rejects inconsistent balances and duplicate identifiers', () => {
    expect(() =>
      allocateCustomerCreditFifo(
        [{ tagihanId: 'bad', nominal: 10n, dibayar: 11n }],
        []
      )
    ).toThrow(RangeError);
    expect(() =>
      allocateCustomerCreditFifo(
        [],
        [
          { pembayaranId: 'same', saldo: 1n },
          { pembayaranId: 'same', saldo: 2n },
        ]
      )
    ).toThrow('Sumber kredit duplikat.');
  });
});
