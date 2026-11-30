export interface InvoiceBalance {
  tagihanId: string;
  nominal: bigint;
  dibayar: bigint;
}

export interface PaymentAllocation {
  tagihanId: string;
  nominal: bigint;
}

export interface PaymentAllocationResult {
  allocations: PaymentAllocation[];
  kredit: bigint;
}

export function allocatePaymentFifo(
  invoices: readonly InvoiceBalance[],
  paymentAmount: bigint
): PaymentAllocationResult {
  if (paymentAmount <= 0n) {
    throw new RangeError('Nominal pembayaran harus lebih besar dari nol.');
  }

  let remaining = paymentAmount;
  const allocations: PaymentAllocation[] = [];
  const seen = new Set<string>();

  for (const invoice of invoices) {
    if (seen.has(invoice.tagihanId)) {
      throw new Error('Daftar tagihan FIFO mengandung ID duplikat.');
    }
    seen.add(invoice.tagihanId);

    if (invoice.nominal < 0n || invoice.dibayar < 0n || invoice.dibayar > invoice.nominal) {
      throw new RangeError('Saldo tagihan tidak valid untuk alokasi pembayaran.');
    }

    if (remaining === 0n) break;
    const outstanding = invoice.nominal - invoice.dibayar;
    if (outstanding === 0n) continue;

    const nominal = outstanding < remaining ? outstanding : remaining;
    allocations.push({ tagihanId: invoice.tagihanId, nominal });
    remaining -= nominal;
  }

  return { allocations, kredit: remaining };
}
