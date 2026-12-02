import { and, eq, inArray, lt, sql } from 'drizzle-orm';

import { db } from '@/db';
import { jobRun, tagihan, tunggakan } from '@/db/schema';
import { JobRunStatus, TagihanStatus, TunggakanStatus } from '@/lib/domain';
import { periodeWib } from '@/lib/wib';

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
  body: () => Promise<{ jumlahDiproses: number; catatan?: string; status?: JobRunStatus }>
): Promise<JobResult> {
  const [run] = await database
    .insert(jobRun)
    .values({ nama, periode, status: JobRunStatus.BERJALAN })
    .returning({ id: jobRun.id });

  try {
    const result = await body();
    const status = result.status ?? JobRunStatus.SELESAI;
    await database
      .update(jobRun)
      .set({
        status,
        selesai: new Date(),
        jumlahDiproses: result.jumlahDiproses,
        catatan: result.catatan ?? null,
      })
      .where(eq(jobRun.id, run.id));
    return { ...result, nama, status };
  } catch (error) {
    await database
      .update(jobRun)
      .set({
        status: JobRunStatus.GAGAL,
        selesai: new Date(),
        catatan: error instanceof Error ? error.message : 'gagal',
      })
      .where(eq(jobRun.id, run.id));
    throw error;
  }
}

export async function markTunggakan(database: CronDatabase = db): Promise<JobResult> {
  const periode = periodeWib(new Date());
  return withJob(database, 'tandai-tunggakan', periode, async () =>
    database.transaction(async (tx) => {
      const now = new Date();
      const overdue = await tx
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
        const inserted = await tx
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
    })
  );
}

export interface InvariantReport {
  nama: string;
  status: JobRunStatus;
  violations: Array<{ invariant: string; jumlah: number }>;
}

export async function checkInvariants(database: CronDatabase = db): Promise<InvariantReport> {
  const periode = periodeWib(new Date());
  let violations: Array<{ invariant: string; jumlah: number }> = [];
  const job = await withJob(database, 'periksa-invariant', periode, async () => {
    const checks: Array<{ invariant: string; query: ReturnType<typeof sql> }> = [
      {
        invariant: 'I-1 pembayaran aktif: total alokasi + kredit keluar = nominal + kredit masuk',
        query: sql`
          WITH allocation_totals AS (
            SELECT pembayaran_id, SUM(nominal) AS total_alokasi
            FROM public.pembayaran_alokasi
            GROUP BY pembayaran_id
          ),
          ledger_totals AS (
            SELECT
              pembayaran_id,
              SUM(CASE WHEN tipe = 'pembatalan_penerimaan' THEN mutasi ELSE 0 END) AS kredit_keluar,
              SUM(CASE WHEN tipe IN ('penerimaan_tunai','penerimaan_transfer','kredit_manual') THEN mutasi ELSE 0 END) AS kredit_masuk
            FROM public.kredit_ledger
            WHERE pembayaran_id IS NOT NULL
            GROUP BY pembayaran_id
          )
          SELECT count(*)::int AS n
          FROM public.pembayaran p
          LEFT JOIN allocation_totals a ON a.pembayaran_id = p.id
          LEFT JOIN ledger_totals l ON l.pembayaran_id = p.id
          WHERE p.dibatalkan_pada IS NULL
            AND COALESCE(a.total_alokasi, 0) + COALESCE(l.kredit_keluar, 0)
                <> p.nominal + COALESCE(l.kredit_masuk, 0)
        `,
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
          SELECT count(*)::int AS n
          FROM (
            SELECT
              n.periode,
              n.last_number,
              COUNT(p.id)::int AS payment_count,
              MIN(substring(p.nomor_pembayaran FROM '^KW-[0-9]{4}-([0-9]+)$')::int) AS first_number,
              MAX(substring(p.nomor_pembayaran FROM '^KW-[0-9]{4}-([0-9]+)$')::int) AS last_payment_number
            FROM public.nomor_urut n
            LEFT JOIN public.pembayaran p
              ON p.nomor_pembayaran LIKE 'KW-' || n.periode || '-%'
            WHERE n.prefix = 'KW'
            GROUP BY n.periode, n.last_number
            HAVING n.last_number <> COUNT(p.id)
              OR (
                n.last_number > 0
                AND (
                  MIN(substring(p.nomor_pembayaran FROM '^KW-[0-9]{4}-([0-9]+)$')::int) <> 1
                  OR MAX(substring(p.nomor_pembayaran FROM '^KW-[0-9]{4}-([0-9]+)$')::int) <> n.last_number
                )
              )
          ) s
        `,
      },
      {
        invariant: 'I-6 setiap pembayaran tunai aktif berada tepat di satu setoran',
        query: sql`
          SELECT count(*)::int AS n FROM (
            SELECT p.id, COUNT(sp.setoran_id) AS cnt
            FROM public.pembayaran p
            LEFT JOIN public.setoran_pembayaran sp ON sp.pembayaran_id = p.id
            WHERE p.metode = 'tunai' AND p.dibatalkan_pada IS NULL
            GROUP BY p.id
            HAVING COUNT(sp.setoran_id) <> 1
          ) s`,
      },
      {
        invariant: 'I-7 total kas masuk harian = total setoran terverifikasi per tanggal',
        query: sql`
          WITH cash_by_day AS (
            SELECT
              (p.dicatat_pada AT TIME ZONE 'Asia/Jakarta')::date AS tanggal,
              SUM(p.nominal) AS total
            FROM public.pembayaran p
            WHERE p.metode = 'tunai' AND p.dibatalkan_pada IS NULL
            GROUP BY 1
          ),
          verified_deposits_by_day AS (
            SELECT
              (p.dicatat_pada AT TIME ZONE 'Asia/Jakarta')::date AS tanggal,
              SUM(sp.nominal) AS total
            FROM public.setoran s
            INNER JOIN public.setoran_pembayaran sp ON sp.setoran_id = s.id
            INNER JOIN public.pembayaran p ON p.id = sp.pembayaran_id
            WHERE s.status IN ('diverifikasi', 'selisih')
              AND p.metode = 'tunai'
              AND p.dibatalkan_pada IS NULL
            GROUP BY 1
          )
          SELECT count(*)::int AS n
          FROM (
            SELECT COALESCE(c.tanggal, d.tanggal) AS tanggal
            FROM cash_by_day c
            FULL OUTER JOIN verified_deposits_by_day d ON d.tanggal = c.tanggal
            WHERE COALESCE(c.total, 0) <> COALESCE(d.total, 0)
          ) s
        `,
      },
    ];

    const found: Array<{ invariant: string; jumlah: number }> = [];
    for (const check of checks) {
      const result = await database.execute(check.query);
      const rows = result.rows as Array<{ n: number }>;
      const jumlah = rows[0]?.n ?? 0;
      if (jumlah > 0) found.push({ invariant: check.invariant, jumlah });
    }

    violations = found;
    const status = found.length === 0 ? JobRunStatus.SELESAI : JobRunStatus.GAGAL;
    return {
      jumlahDiproses: found.length,
      catatan: found.length === 0 ? 'semua invariant lolos' : 'ada pelanggaran invariant',
      status,
    };
  });

  return { nama: job.nama, status: job.status, violations };
}
