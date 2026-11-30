import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import { db } from '@/db';
import { periodeKunci } from '@/db/schema';

import { AppError } from './errors';

type PeriodeExecutor = Pick<typeof db, 'select'>;

export async function assertPeriodeOpen(
  periode: string,
  executor: PeriodeExecutor = db
): Promise<void> {
  const rows = await executor
    .select({ id: periodeKunci.id })
    .from(periodeKunci)
    .where(
      and(
        eq(periodeKunci.periode, periode),
        isNotNull(periodeKunci.ditutupPada),
        isNull(periodeKunci.dibukaPada)
      )
    )
    .limit(1);

  if (rows.length > 0) {
    throw new AppError('PERIODE_TERKUNCI');
  }
}
