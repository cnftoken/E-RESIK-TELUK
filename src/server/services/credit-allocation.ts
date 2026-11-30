export interface CreditInvoiceBalance {
  tagihanId: string;
  nominal: bigint;
  dibayar: bigint;
}

export interface CreditSourceBalance {
  pembayaranId: string;
  saldo: bigint;
}

export interface CreditAllocation {
  pembayaranId: string;
  tagihanId: string;
  nominal: bigint;
}

export interface CreditAllocationResult {
  allocations: CreditAllocation[];
  invoiceBalances: Array<{ tagihanId: string; dibayar: bigint }>;
  remainingCredits: CreditSourceBalance[];
}

export function allocateCustomerCreditFifo(
  invoices: readonly CreditInvoiceBalance[],
  sources: readonly CreditSourceBalance[]
): CreditAllocationResult {
  const invoiceIds = new Set<string>();
  const paymentIds = new Set<string>();

  for (const invoice of invoices) {
    if (invoiceIds.has(invoice.tagihanId)) throw new Error('ID tagihan kredit duplikat.');
    invoiceIds.add(invoice.tagihanId);
    if (invoice.nominal < 0n || invoice.dibayar < 0n || invoice.dibayar > invoice.nominal) {
      throw new RangeError('Saldo tagihan tidak valid untuk pemakaian kredit.');
    }
  }

  const remaining = new Map<string, bigint>();
  for (const source of sources) {
    if (paymentIds.has(source.pembayaranId)) throw new Error('Sumber kredit duplikat.');
    paymentIds.add(source.pembayaranId);
    if (source.saldo < 0n) throw new RangeError('Saldo kredit tidak boleh negatif.');
    remaining.set(source.pembayaranId, source.saldo);
  }

  const allocations: CreditAllocation[] = [];
  const invoiceBalances: Array<{ tagihanId: string; dibayar: bigint }> = [];

  for (const invoice of invoices) {
    let outstanding = invoice.nominal - invoice.dibayar;
    let paid = invoice.dibayar;
    if (outstanding === 0n) continue;

    for (const source of sources) {
      if (outstanding === 0n) break;
      const available = remaining.get(source.pembayaranId) ?? 0n;
      if (available === 0n) continue;
      const used = available < outstanding ? available : outstanding;
      allocations.push({
        pembayaranId: source.pembayaranId,
        tagihanId: invoice.tagihanId,
        nominal: used,
      });
      remaining.set(source.pembayaranId, available - used);
      outstanding -= used;
      paid += used;
    }

    if (paid !== invoice.dibayar) {
      invoiceBalances.push({ tagihanId: invoice.tagihanId, dibayar: paid });
    }
  }

  return {
    allocations,
    invoiceBalances,
    remainingCredits: sources.map((source) => ({
      pembayaranId: source.pembayaranId,
      saldo: remaining.get(source.pembayaranId) ?? 0n,
    })),
  };
}
