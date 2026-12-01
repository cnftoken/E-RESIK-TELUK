import { and, eq, inArray, lt, sql } from 'drizzle-orm';

import { db } from '@/db';
import { jobRun, outboxNotifikasi, tagihan, tunggakan } from '@/db/schema';
import { JobRunStatus, TagihanStatus, TunggakanStatus } from '@/lib/domain';
import { periodeWib, tanggalWib } from '@/lib/wib';

export interface JobResult {
  nama: string;
  status: JobRunStatus;
  jumlahDiproses: number;
  catatan?: string;
}

type CronDatabase = Pick<
  typeof db,
  'transaction' | 'select' | 'insert' | 'update' | 'delete' | 'execute'
>;

async function withJob(
  database: CronDatabase,
  nama: string,
  periode: string | null,
  body: () => Promise<{ jumlahDiproses: number; catatan?: string }>
): Promise<JobResult> {
  return database.transaction(async (tx) => {
    const [run] = await tx
      .insert(jobRun)
      .values({ nama, periode, status: JobRunStatus.BERJALAN })
      .returning({ id: jobRun.id });
    try {
      const result = await body();
      await tx
        .update(jobRun)
        .set({
          status: JobRunStatus.SELESAI,
          selesai: new Date(),
          jumlahDiproses: result.jumlahDiproses,
          catatan: result.catatan ?? null,
        })
        .where(eq(jobRun.id, run.id));
      return { nama, status: JobRunStatus.SELESAI, ...result };
    } catch (error) {
      await tx
        .update(jobRun)
        .set({
          status: JobRunStatus.GAGAL,
          selesai: new Date(),
          catatan: error instanceof Error ? error.message : 'gagal',
        })
        .where(eq(jobRun.id, run.id));
      throw error;
    }
  });
}

export async function processOutbox(database: CronDatabase = db): Promise<JobResult> {
  return withJob(database, 'proses-outbox', null, async () => {
    const pending = await database
      .select({ id: outboxNotifikasi.id })
      .from(outboxNotifikasi)
      .where(eq(outboxNotifikasi.status, 'pending'))
      .limit(100);
    if (pending.length === 0) {
      return { jumlahDiproses: 0, catatan: 'Tidak ada outbox pending' };
    }
    await database
      .update(outboxNotifikasi)
      .set({ status: 'sent', sentAt: new Date(), attempts: sql`${outboxNotifikasi.attempts} + 1` })
      .where(
        inArray(
          outboxNotifikasi.id,
          pending.map((p) => p.id)
        )
      );
    return { jumlahDiproses: pending.length, catatan: 'dry-run: ditandai terkirim' };
  });
}

export async function markTunggakan(database: CronDatabase = db): Promise<JobResult> {
  const periode = periodeWib(new Date());
  return withJob(database, 'tandai-tunggakan', periode, async () => {
    const now = new Date();
    const overdue = await database
      .select({
        pelangganId: tagihan.pelangganId,
        id: tagihan.id,
        nominal: tagihan.nominal,
        dibayar: tagihan.dibayar,
      })
      .from(tagihan)
      .where(
        and(
          inArray(tagihan.status, [TagihanStatus.TERBIT, TagihanStatus.SEBAGIAN]),
          lt(tagihan.jatuhTempo, now)
        )
      );

    if (overdue.length === 0) {
      return { jumlahDiproses: 0, catatan: 'Tidak ada tagihan jatuh tempo' };
    }

    const byCustomer = new Map<string, { ids: string[]; total: bigint }>();
    for (const row of overdue) {
      const entry = byCustomer.get(row.pelangganId) ?? { ids: [], total: 0n };
      entry.ids.push(row.id);
      entry.total += row.nominal - row.dibayar;
      byCustomer.set(row.pelangganId, entry);
    }

    let processed = 0;
    for (const [pelangganId, entry] of byCustomer) {
      const nomorTunggakan = `TUNG-${periode.replace('-', '')}-${pelangganId.slice(0, 8).toUpperCase()}`;
      const inserted = await database
        .insert(tunggakan)
        .values({
          nomorTunggakan,
          pelangganId,
          tagihanIds: entry.ids,
          totalNominal: entry.total,
          status: TunggakanStatus.TERBUKA,
        })
        .onConflictDoNothing({ target: tunggakan.nomorTunggakan })
        .returning({ id: tunggakan.id });
      if (inserted.length > 0) processed += 1;
    }
    return { jumlahDiproses: processed, catatan: `periode ${periode}` };
  });
}

export interface InvariantReport {
  nama: string;
  status: JobRunStatus;
  violations: Array<{ invariant: string; jumlah: number }>;
}

export async function checkInvariants(database: CronDatabase = db): Promise<InvariantReport> {
  const periode = periodeWib(new Date());
  const checks: Array<{ invariant: string; query: ReturnType<typeof sql> }> = [
    {
      invariant: 'I-1 tagihan dibayar <= nominal',
      query: sql`SELECT count(*)::int AS n FROM public.tagihan WHERE dibayar > nominal OR dibayar < 0`,
    },
    {
      invariant: 'I-2 kredit ledger tidak negatif per pelanggan',
      query: sql`SELECT count(*)::int AS n FROM (
        SELECT pelanggan_id FROM public.kredit_ledger GROUP BY pelanggan_id
        HAVING sum(mutasi) < 0) s`,
    },
    {
      invariant: 'I-3 pembayaran nominal positif',
      query: sql`SELECT count(*)::int AS n FROM public.pembayaran WHERE nominal <= 0`,
    },
    {
      invariant: 'I-4 alokasi tidak melebihi nominal tagihan',
      query: sql`SELECT count(*)::int AS n FROM (
        SELECT t.id FROM public.tagihan t
        JOIN (SELECT tagihan_id, sum(nominal) s FROM public.pembayaran_alokasi GROUP BY tagihan_id) a
        ON a.tagihan_id = t.id WHERE a.s > t.nominal) s`,
    },
  ];

  const violations: Array<{ invariant: string; jumlah: number }> = [];
  for (const check of checks) {
    const result = await database.execute(check.query);
    const rows = result.rows as Array<{ n: number }>;
    const jumlah = rows[0]?.n ?? 0;
    if (jumlah > 0) violations.push({ invariant: check.invariant, jumlah });
  }

  const status = violations.length === 0 ? JobRunStatus.SELESAI : JobRunStatus.GAGAL;
  await database.insert(jobRun).values({
    nama: 'periksa-invariant',
    periode,
    status,
    selesai: new Date(),
    jumlahDiproses: violations.length,
    catatan: violations.length === 0 ? 'semua invariant lolos' : 'ada pelanggaran invariant',
  });

  return { nama: 'periksa-invariant', status, violations };
}

export function currentTanggalWib(): string {
  return tanggalWib(new Date());
}
