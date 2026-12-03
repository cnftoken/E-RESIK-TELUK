import { sql } from 'drizzle-orm';

import { db } from '@/db';
import { nomorUrut } from '@/db/schema';
import { periodeWib } from '@/lib/wib';

type TransactionExecutor = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Allocates a permanent, sequential customer number inside the caller's transaction.
 * The unique (prefix, period) counter row serializes concurrent registrations.
 */
export async function generateNomorPelanggan(tx: TransactionExecutor): Promise<string> {
  const year = periodeWib(new Date()).slice(0, 4);
  const [sequence] = await tx
    .insert(nomorUrut)
    .values({ prefix: 'PLG', periode: year, lastNumber: 1 })
    .onConflictDoUpdate({
      target: [nomorUrut.prefix, nomorUrut.periode],
      set: { lastNumber: sql`${nomorUrut.lastNumber} + 1` },
    })
    .returning({ lastNumber: nomorUrut.lastNumber });

  if (!sequence) throw new Error('Nomor pelanggan tidak dapat dibuat.');
  return `PLG-${year}-${String(sequence.lastNumber).padStart(6, '0')}`;
}
