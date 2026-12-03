import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '@/db';
import * as schema from '@/db/schema';
import { PembayaranMetode, StatusPembayaran, TagihanStatus } from '@/lib/domain';
import { getStorage } from '@/lib/storage';
import { buildReportAccess } from '@/server/services/laporan-access';
import { countReportRows, getReports } from '@/server/services/laporan';
import { buildReportAccess } from '@/server/services/laporan-access';
import {
  cleanupExpiredReportExports,
  createReportExportJob,
  getReportExportJob,
  processReportExportJob,
} from '@/server/services/laporan-export';
import { consumeReportExportRateLimit } from '@/server/services/report-export-rate-limit';

const connectionString = process.env.CHECK_DATABASE_URL;
if (!connectionString) {
  throw new Error('CHECK_DATABASE_URL wajib diisi untuk test integrasi laporan.');
}

const pool = new Pool({ connectionString, max: 2 });
let storageLocation: string | null = null;
const ids = {
  wilayah: randomUUID(),
  kategori: randomUUID(),
  user: randomUUID(),
  pelanggan: randomUUID(),
  tarif: randomUUID(),
  tagihan: randomUUID(),
  pembayaran: randomUUID(),
};

const truncateTables = [
  'users',
  'sessions',
  'accounts',
  'verifications',
  'wilayah',
  'kategori',
  'pelanggan',
  'tarif',
  'tagihan',
  'pembayaran',
  'tunggakan',
  'setoran',
  'setoran_detail',
  'buku_kas',
  'kas_transaksi',
  'keluhan',
  'pengangkutan',
  'penyuluhan',
  'pengumuman',
  'audit_log',
  'nomor_urut',
  'outbox_notifikasi',
  'settings',
  'pembayaran_alokasi',
  'kredit_ledger',
  'setoran_pembayaran',
  'pembayaran_rekonsiliasi',
  'tagihan_saldo_historis',
  'pembayaran_alokasi_reversal',
  'periode_kunci',
  'job_run',
  'permintaan_persetujuan',
  'login_attempt',
  'report_export_job',
  'report_export_rate_limit',
];

async function resetDatabase() {
  const tables = truncateTables.map((table) => `public."${table}"`).join(', ');
  await pool.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}

async function seedReportFixture() {
  await db.transaction(async (tx) => {
    await tx.insert(schema.wilayah).values({
      id: ids.wilayah,
      kode: 'LAP-IT-W',
      nama: 'Wilayah Laporan IT',
    });
    await tx.insert(schema.kategori).values({
      id: ids.kategori,
      kode: 'LAP-IT-K',
      nama: 'Kategori Laporan IT',
    });
    await tx.insert(schema.users).values({
      id: ids.user,
      email: `laporan-${ids.user}@example.test`,
      name: 'Petugas Laporan IT',
      role: 'bendahara',
    });
    await tx.insert(schema.pelanggan).values({
      id: ids.pelanggan,
      nomorPelanggan: `LAP-${ids.pelanggan.slice(0, 8)}`,
      nama: 'Pelanggan Laporan IT',
      nikEncrypted: 'encrypted',
      nikIv: 'iv',
      nikAuthTag: 'tag',
      alamat: 'Alamat Laporan IT',
      rt: '01',
      rw: '01',
      wilayahId: ids.wilayah,
      kategoriId: ids.kategori,
    });
    await tx.insert(schema.tarif).values({
      id: ids.tarif,
      kode: `LAP-TRF-${ids.tarif.slice(0, 6)}`,
      nama: 'Tarif Laporan IT',
      kategoriId: ids.kategori,
      nominal: 100_000n,
      status: 'disetujui',
      berlakuMulai: new Date('2099-01-01T00:00:00.000Z'),
    });
    await tx.insert(schema.tagihan).values({
      id: ids.tagihan,
      nomorTagihan: `LAP-TAG-${ids.tagihan.slice(0, 8)}`,
      pelangganId: ids.pelanggan,
      tarifId: ids.tarif,
      periode: '2099-12',
      nominal: 100_000n,
      dibayar: 5_000n,
      jatuhTempo: new Date('2099-12-31T17:00:00.000Z'),
      status: TagihanStatus.SEBAGIAN,
    });
    await tx.insert(schema.pembayaran).values({
      id: ids.pembayaran,
      nomorPembayaran: `LAP-PAY-${ids.pembayaran.slice(0, 8)}`,
      tagihanId: ids.tagihan,
      pelangganId: ids.pelanggan,
      nominal: 5_000n,
      metode: PembayaranMetode.TRANSFER,
      status: StatusPembayaran.AKTIF,
      idempotencyKey: `laporan-${ids.pembayaran}`,
      dicatatOleh: ids.user,
      dicatatPada: new Date('2099-11-30T17:30:00.000Z'),
    });
    await tx.insert(schema.pembayaranAlokasi).values({
      pembayaranId: ids.pembayaran,
      tagihanId: ids.tagihan,
      nominal: 5_000n,
    });
  });
}

beforeAll(async () => {
  await resetDatabase();
  await seedReportFixture();
});

afterAll(async () => {
  if (storageLocation) await (await getStorage()).delete(storageLocation);
  await resetDatabase();
  await pool.end();
});

describe('FR-LAP-07 export rate limit', () => {
  it('mengizinkan satu permintaan dan menolak permintaan berikutnya selama 15 menit', async () => {
    const first = await consumeReportExportRateLimit(ids.user);
    const second = await consumeReportExportRateLimit(ids.user);

    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(false);
    expect(second.retryAfterMs).toBeGreaterThan(0);
    expect(second.retryAfterMs).toBeLessThanOrEqual(15 * 60 * 1000);

    await db
      .update(schema.reportExportRateLimit)
      .set({ windowStartedAt: new Date(Date.now() - 15 * 60 * 1000 - 1) })
      .where(eq(schema.reportExportRateLimit.userId, ids.user));

    const afterWindow = await consumeReportExportRateLimit(ids.user);
    expect(afterWindow.allowed).toBe(true);
  });
});

describe('FR-LAP-01 sampai FR-LAP-06 report queries', () => {
  it('mengelompokkan pembayaran berdasarkan tanggal WIB dan menghitung baris ekspor secara akurat', async () => {
    const filters = {
      periode: '2099-12',
      tanggalMulai: '2099-12-01',
      tanggalSelesai: '2099-12-01',
    };

    const access = buildReportAccess({ role: 'bendahara' });
    const reports = await getReports(filters, access);
    const rowCount = await countReportRows(filters, access);
    const actualRows =
      reports.revenue.length +
      reports.arrears.length +
      reports.payments.length +
      reports.monthlyPayments.length +
      reports.customers.length +
      reports.deposits.length +
      reports.collections.length +
      reports.operations.length +
      reports.education.length;

    expect(reports.revenue).toHaveLength(1);
    expect(reports.revenue[0]).toMatchObject({
      periode: '2099-12',
      wilayah: 'Wilayah Laporan IT',
      kategori: 'Kategori Laporan IT',
      totalTagihan: '100000',
      realisasi: '5000',
      persentase: 5,
    });
    expect(reports.payments).toHaveLength(1);
    expect(reports.payments[0]).toMatchObject({
      tanggal: '2099-12-01',
      metode: PembayaranMetode.TRANSFER,
      total: '5000',
    });
    expect(reports.monthlyPayments).toHaveLength(1);
    expect(reports.monthlyPayments[0].bulan).toBe('2099-12');
    expect(reports.customers).toHaveLength(1);
    expect(rowCount).toBe(actualRows);
    expect(rowCount).toBe(4);
  });

  it('menerapkan scope wilayah petugas pada seluruh agregat laporan', async () => {
    const filters = {
      periode: '2099-12',
      tanggalMulai: '2099-12-01',
      tanggalSelesai: '2099-12-01',
    };
    const assignedAccess = buildReportAccess({
      role: 'seksi_iuran',
      wilayahId: ids.wilayah,
    });
    const otherRegionAccess = buildReportAccess({
      role: 'seksi_iuran',
      wilayahId: randomUUID(),
    });

    const assignedReports = await getReports(filters, assignedAccess);
    expect(assignedReports.revenue).toHaveLength(1);
    expect(assignedReports.payments).toHaveLength(1);
    expect(assignedReports.monthlyPayments).toHaveLength(1);
    expect(assignedReports.customers).toHaveLength(1);
    expect(assignedReports.operations).toHaveLength(0);
    expect(assignedReports.education).toHaveLength(0);

    const otherRegionReports = await getReports(filters, otherRegionAccess);
    const otherRegionCount = await countReportRows(filters, otherRegionAccess);
    expect(Object.values(otherRegionReports).every((rows) => rows.length === 0)).toBe(true);
    expect(otherRegionCount).toBe(0);
  });

  it('memproses ekspor besar sebagai job persisten dan menghapus berkas setelah kedaluwarsa', async () => {
    const filters = {
      periode: '2099-12',
      tanggalMulai: '2099-12-01',
      tanggalSelesai: '2099-12-01',
    };
    const created = await createReportExportJob({
      userId: ids.user,
      format: 'csv',
      filters,
      rowCount: 10_001,
    });

    expect(created.status).toBe('queued');

    const completed = await processReportExportJob(created.id, ids.user);
    expect(completed).toMatchObject({
      id: created.id,
      status: 'completed',
      rowCount: 4,
    });

    const job = await getReportExportJob(created.id, ids.user);
    expect(job?.expiresAt?.getTime()).toBeGreaterThan(Date.now());
    expect(job?.storageKey).toBeTruthy();
    storageLocation = job?.storageKey ?? null;

    const stream = storageLocation ? await (await getStorage()).get(storageLocation) : null;
    expect(stream).not.toBeNull();
    expect(await new Response(stream).text()).toContain('FR-LAP-06');

    const repeated = await processReportExportJob(created.id, ids.user);
    expect(repeated).toMatchObject({ id: created.id, status: 'completed' });

    await db
      .update(schema.reportExportJob)
      .set({ expiresAt: new Date(Date.now() - 1) })
      .where(eq(schema.reportExportJob.id, created.id));
    expect(await cleanupExpiredReportExports()).toBe(1);

    const expired = await getReportExportJob(created.id, ids.user);
    expect(expired?.status).toBe('expired');
    expect(expired?.storageKey).toBeNull();
    if (storageLocation) {
      await expect((await getStorage()).get(storageLocation)).resolves.toBeNull();
    }
    storageLocation = null;
  });
});
