import { sql } from 'drizzle-orm';

import { db } from '@/db';
import { nomorUrut } from '@/db/schema';
import { periodeWib } from '@/lib/wib';

type TransactionExecutor = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function generateNomorBerurutan(
  tx: TransactionExecutor,
  prefix: string,
  date: Date
): Promise<string> {
  const period = periodeWib(date);
  const [sequence] = await tx
    .insert(nomorUrut)
    .values({ prefix, periode: period, lastNumber: 1 })
    .onConflictDoUpdate({
      target: [nomorUrut.prefix, nomorUrut.periode],
      set: { lastNumber: sql`${nomorUrut.lastNumber} + 1` },
    })
    .returning({ lastNumber: nomorUrut.lastNumber });

  if (!sequence) throw new Error('Nomor dokumen tidak dapat dibuat.');
  return `${prefix}-${period.replace('-', '')}-${String(sequence.lastNumber).padStart(6, '0')}`;
}
