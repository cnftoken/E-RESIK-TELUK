import { and, eq, inArray, lt, sql } from 'drizzle-orm';

import { db } from '@/db';
import { jobRun, outboxNotifikasi, tagihan, tunggakan } from '@/db/schema';
import { JobRunStatus, TagihanStatus, TunggakanStatus } from '@/lib/domain';
import { getNotificationAdapter } from '@/lib/notifications';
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
    const adapter = await getNotificationAdapter();

    const pending = await database
      .select({
        id: outboxNotifikasi.id,
        channel: outboxNotifikasi.channel,
        recipient: outboxNotifikasi.recipient,
        subject: outboxNotifikasi.subject,
        body: outboxNotifikasi.body,
        attempts: outboxNotifikasi.attempts,
      })
      .from(outboxNotifikasi)
      .where(eq(outboxNotifikasi.status, 'pending'))
      .limit(100);

    if (pending.length === 0) {
      return { jumlahDiproses: 0, catatan: 'Tidak ada outbox pending' };
    }

    let processed = 0;
    let failed = 0;

    for (const item of pending) {
      const maxAttempts = 3;
      const currentAttempts = item.attempts + 1;

      if (currentAttempts > maxAttempts) {
        await database
          .update(outboxNotifikasi)
          .set({
            status: 'failed',
            lastError: 'Max attempts exceeded',
            attempts: currentAttempts,
          })
          .where(eq(outboxNotifikasi.id, item.id));
        failed++;
        continue;
      }

      try {
        const result = await adapter.send({
          channel: item.channel as 'email' | 'whatsapp',
          recipient: item.recipient,
          subject: item.subject || undefined,
          body: item.body,
        });

        if (result.success) {
          await database
            .update(outboxNotifikasi)
            .set({
              status: 'sent',
              sentAt: new Date(),
              attempts: currentAttempts,
            })
            .where(eq(outboxNotifikasi.id, item.id));
          processed++;
        } else {
          await database
            .update(outboxNotifikasi)
            .set({
              status: 'pending',
              lastError: result.error,
              attempts: currentAttempts,
            })
            .where(eq(outboxNotifikasi.id, item.id));
          failed++;
        }
      } catch (error) {
        await database
          .update(outboxNotifikasi)
          .set({
            status: 'pending',
            lastError: error instanceof Error ? error.message : 'Unknown error',
            attempts: currentAttempts,
          })
          .where(eq(outboxNotifikasi.id, item.id));
        failed++;
      }
    }

    return {
      jumlahDiproses: processed,
      catatan: `Berhasil: ${processed}, Gagal: ${failed}`,
    };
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
      invariant: 'I-1 pembayaran aktif: total alokasi + kredit keluar = nominal + kredit masuk',
      query: sql`
        SELECT count(*)::int AS n FROM (
          SELECT p.id,
            COALESCE(SUM(pa.nominal), 0) + COALESCE(SUM(CASE WHEN kl.tipe = 'pembatalan_penerimaan' THEN kl.mutasi ELSE 0 END), 0) AS alokasi_kredit_keluar,
            p.nominal + COALESCE(SUM(CASE WHEN kl.tipe IN ('penerimaan_tunai','penerimaan_transfer','kredit_manual') THEN kl.mutasi ELSE 0 END), 0) AS nominal_kredit_masuk
          FROM public.pembayaran p
          LEFT JOIN public.pembayaran_alokasi pa ON pa.pembayaran_id = p.id
          LEFT JOIN public.kredit_ledger kl ON kl.pembayaran_id = p.id
          WHERE p.dibatalkan_pada IS NULL
          GROUP BY p.id, p.nominal
          HAVING COALESCE(SUM(pa.nominal), 0) + COALESCE(SUM(CASE WHEN kl.tipe = 'pembatalan_penerimaan' THEN kl.mutasi ELSE 0 END), 0)
                 <> p.nominal + COALESCE(SUM(CASE WHEN kl.tipe IN ('penerimaan_tunai','penerimaan_transfer','kredit_manual') THEN kl.mutasi ELSE 0 END), 0)
        ) s`,
    },
    {
      invariant: 'I-2 tagihan.dibayar sama dengan total alokasi dari pembayaran aktif',
      query: sql`
        SELECT count(*)::int AS n FROM (
          SELECT t.id, t.dibayar, COALESCE(SUM(pa.nominal), 0) AS total_alokasi
          FROM public.tagihan t
          LEFT JOIN public.pembayaran_alokasi pa ON pa.tagihan_id = t.id
          LEFT JOIN public.pembayaran p ON p.id = pa.pembayaran_id
          WHERE p.dibatalkan_pada IS NULL OR p.id IS NULL
          GROUP BY t.id, t.dibayar
          HAVING t.dibayar <> COALESCE(SUM(pa.nominal), 0)
        ) s`,
    },
    {
      invariant: 'I-3 0 <= dibayar <= nominal untuk semua tagihan',
      query: sql`SELECT count(*)::int AS n FROM public.tagihan WHERE dibayar < 0 OR dibayar > nominal`,
    },
    {
      invariant: 'I-4 saldo kredit pelanggan tidak negatif',
      query: sql`
        SELECT count(*)::int AS n FROM (
          SELECT pelanggan_id, SUM(mutasi) AS saldo FROM public.kredit_ledger
          GROUP BY pelanggan_id
          HAVING SUM(mutasi) < 0
        ) s`,
    },
    {
      invariant: 'I-5 nomor kuitansi unik per tahun tanpa lompatan',
      query: sql`
        SELECT count(*)::int AS n FROM (
          SELECT tahun, nomor_urut,
            LAG(nomor_urut) OVER (PARTITION BY tahun ORDER BY nomor_urut) AS prev
          FROM public.nomor_urut
          WHERE entitas = 'kuitansi'
        ) s WHERE prev IS NOT NULL AND nomor_urut <> prev + 1`,
    },
    {
      invariant: 'I-6 setiap pembayaran tunai aktif berada tepat di satu setoran',
      query: sql`
        SELECT count(*)::int AS n FROM (
          SELECT p.id, COUNT(sp.setoran_id) AS cnt
          FROM public.pembayaran p
          LEFT JOIN public.setoran_pembayaran sp ON sp.pembayaran_id = p.id
          WHERE p.metode = 'TUNAI' AND p.dibatalkan_pada IS NULL
          GROUP BY p.id
          HAVING COUNT(sp.setoran_id) <> 1
        ) s`,
    },
    {
      invariant: 'I-7 total kas masuk harian = total setoran terverifikasi per tanggal',
      query: sql`
        SELECT count(*)::int AS n FROM (
          SELECT k.tanggal, SUM(k.nominal) AS kas_total, SUM(s.total_nominal) AS setoran_total
          FROM public.kas k
          LEFT JOIN public.setoran s ON s.tanggal = k.tanggal AND s.status = 'TERVERIFIKASI'
          GROUP BY k.tanggal
          HAVING COALESCE(SUM(k.nominal), 0) <> COALESCE(SUM(s.total_nominal), 0)
        ) s`,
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
