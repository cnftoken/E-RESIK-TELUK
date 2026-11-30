import { describe, expect, it } from 'vitest';

import { allocatePaymentFifo } from '@/server/services/payment-allocation';

describe('allocatePaymentFifo', () => {
  it('allocates oldest invoice first and continues into later invoices', () => {
    const result = allocatePaymentFifo(
      [
        { tagihanId: 'oldest', nominal: 100n, dibayar: 25n },
        { tagihanId: 'newer', nominal: 200n, dibayar: 0n },
      ],
      125n
    );

    expect(result.allocations).toEqual([
      { tagihanId: 'oldest', nominal: 75n },
      { tagihanId: 'newer', nominal: 50n },
    ]);
    expect(result.kredit).toBe(0n);
  });

  it('keeps excess payment as customer credit', () => {
    const result = allocatePaymentFifo(
      [{ tagihanId: 'invoice', nominal: 100n, dibayar: 0n }],
      150n
    );

    expect(result.allocations).toEqual([{ tagihanId: 'invoice', nominal: 100n }]);
    expect(result.kredit).toBe(50n);
  });

  it('records a full payment as credit when no open invoice exists', () => {
    const result = allocatePaymentFifo([], 750n);

    expect(result.allocations).toEqual([]);
    expect(result.kredit).toBe(750n);
  });

  it('skips fully paid invoices without changing FIFO order', () => {
    const result = allocatePaymentFifo(
      [
        { tagihanId: 'paid', nominal: 100n, dibayar: 100n },
        { tagihanId: 'open', nominal: 100n, dibayar: 0n },
      ],
      40n
    );

    expect(result.allocations).toEqual([{ tagihanId: 'open', nominal: 40n }]);
    expect(result.kredit).toBe(0n);
  });

  it('rejects invalid amounts and inconsistent invoice balances', () => {
    expect(() => allocatePaymentFifo([], 0n)).toThrow(RangeError);
    expect(() =>
      allocatePaymentFifo([{ tagihanId: 'bad', nominal: 10n, dibayar: 11n }], 5n)
    ).toThrow(RangeError);
  });

  it('rejects duplicate invoice identifiers', () => {
    expect(() =>
      allocatePaymentFifo(
        [
          { tagihanId: 'same', nominal: 10n, dibayar: 0n },
          { tagihanId: 'same', nominal: 10n, dibayar: 0n },
        ],
        15n
      )
    ).toThrow('Daftar tagihan FIFO mengandung ID duplikat.');
  });
});
