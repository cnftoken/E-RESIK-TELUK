import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import * as schema from '@/db/schema';
import { PembayaranMetode, SetoranStatus, TagihanStatus } from '@/lib/domain';
import { markTunggakan } from '@/server/services/cron';
import { recordPayment } from '@/server/services/pembayaran';
import { detachPaymentFromDraftSetoran } from '@/server/services/setoran-reconciliation';

const connectionString = process.env.CHECK_DATABASE_URL;
if (!connectionString) {
  throw new Error('CHECK_DATABASE_URL wajib diisi untuk test integrasi pembayaran (TC-01/TC-02).');
}

const pool = new Pool({ connectionString, max: 4 });
const db = drizzle(pool, { schema });

const ids = {
  wilayah: randomUUID(),
  kategori: randomUUID(),
  user: randomUUID(),
  pelanggan: randomUUID(),
  tarif: randomUUID(),
  tagihan: randomUUID(),
};

const TRUNCATE_TABLES = [
  'pembayaran_alokasi_reversal',
  'setoran_pembayaran',
  'setoran_detail',
  'setoran',
  'pembayaran_alokasi',
  'kredit_ledger',
  'pembayaran',
  'tagihan',
  'tarif',
  'pelanggan',
  'users',
  'kategori',
  'wilayah',
  'audit_log',
  'nomor_urut',
  'outbox_notifikasi',
  'tunggakan',
  'job_run',
];

async function reset(): Promise<void> {
  const safe = TRUNCATE_TABLES.map((t) => `public."${t}"`).join(', ');
  await pool.query(`TRUNCATE ${safe} RESTART IDENTITY CASCADE`);
}

async function seed(): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.insert(schema.wilayah).values({ id: ids.wilayah, kode: 'IT-W', nama: 'Wilayah IT' });
    await tx
      .insert(schema.kategori)
      .values({ id: ids.kategori, kode: 'IT-K', nama: 'Kategori IT' });
    await tx.insert(schema.users).values({
      id: ids.user,
      email: `it-${ids.user}@example.test`,
      name: 'Petugas IT',
      role: 'bendahara',
    });
    await tx.insert(schema.pelanggan).values({
      id: ids.pelanggan,
      nomorPelanggan: `IT-${ids.pelanggan.slice(0, 8)}`,
      nama: 'Pelanggan IT',
      nikEncrypted: 'x',
      nikIv: 'x',
      nikAuthTag: 'x',
      alamat: 'Alamat IT',
      rt: '01',
      rw: '01',
      wilayahId: ids.wilayah,
      kategoriId: ids.kategori,
    });
    await tx.insert(schema.tarif).values({
      id: ids.tarif,
      kode: `IT-TRF-${ids.tarif.slice(0, 6)}`,
      nama: 'Tarif IT',
      kategoriId: ids.kategori,
      nominal: 1000n,
      status: 'disetujui',
      berlakuMulai: new Date(),
    });
    await tx.insert(schema.tagihan).values({
      id: ids.tagihan,
      nomorTagihan: `IT-TAG-${ids.tagihan.slice(0, 8)}`,
      pelangganId: ids.pelanggan,
      tarifId: ids.tarif,
      periode: '2099-12',
      nominal: 100000n,
      dibayar: 0n,
      jatuhTempo: new Date(),
      status: TagihanStatus.TERBIT,
    });
  });
}

async function cleanup(): Promise<void> {
  await reset();
}

beforeAll(async () => {
  await reset();
  await seed();
});
afterAll(async () => {
  await cleanup();
  await pool.end();
});

describe('recordPayment concurrency (TC-01/TC-02)', () => {
  it('TC-09: prevents field officers from recording payments outside their assigned region', async () => {
    const idempotencyKey = `it-${ids.tagihan}-region`;
    await expect(
      db.transaction((tx) =>
        recordPayment(tx, {
          pelangganId: ids.pelanggan,
          nominal: 10000n,
          metode: PembayaranMetode.TUNAI,
          referensi: null,
          idempotencyKey,
          dicatatPada: new Date('2026-12-15T02:00:00Z'),
          dicatatOleh: ids.user,
          isFieldOfficer: true,
          wilayahId: randomUUID(),
        })
      )
    ).rejects.toThrow('Pelanggan tidak ditemukan atau tidak aktif.');

    const payments = await db
      .select({ id: schema.pembayaran.id })
      .from(schema.pembayaran)
      .where(eq(schema.pembayaran.idempotencyKey, idempotencyKey));
    expect(payments).toHaveLength(0);
  });

  it('serializes two parallel payments so the invoice is never over-allocated', async () => {
    const baseInput = {
      pelangganId: ids.pelanggan,
      metode: PembayaranMetode.TUNAI,
      referensi: null,
      dicatatPada: new Date('2026-12-15T02:00:00Z'),
      dicatatOleh: ids.user,
      isFieldOfficer: false,
    };

    const [r1, r2] = await Promise.all([
      db.transaction((tx) =>
        recordPayment(tx, { ...baseInput, nominal: 60000n, idempotencyKey: `it-${ids.tagihan}-a` })
      ),
      db.transaction((tx) =>
        recordPayment(tx, { ...baseInput, nominal: 60000n, idempotencyKey: `it-${ids.tagihan}-b` })
      ),
    ]);

    expect(r1.nomorKuitansi).not.toBe(r2.nomorKuitansi);

    const invoice = await db
      .select({ nominal: schema.tagihan.nominal, dibayar: schema.tagihan.dibayar })
      .from(schema.tagihan)
      .where(eq(schema.tagihan.id, ids.tagihan))
      .limit(1);

    expect(invoice[0].dibayar).toBe(100000n);
    expect(invoice[0].dibayar).toBeLessThanOrEqual(invoice[0].nominal);

    const kredit = await db
      .select({ mutasi: schema.kreditLedger.mutasi })
      .from(schema.kreditLedger)
      .where(eq(schema.kreditLedger.pelangganId, ids.pelanggan));
    const totalKredit = kredit.reduce((sum, k) => sum + k.mutasi, 0n);
    expect(totalKredit).toBe(20000n);
  });

  it('is idempotent for a repeated idempotency key', async () => {
    const input = {
      pelangganId: ids.pelanggan,
      nominal: 10000n,
      metode: PembayaranMetode.TUNAI,
      referensi: null,
      idempotencyKey: `it-${ids.tagihan}-idem`,
      dicatatPada: new Date('2026-12-15T02:00:00Z'),
      dicatatOleh: ids.user,
      isFieldOfficer: false,
    };
    const first = await db.transaction((tx) => recordPayment(tx, input));
    const second = await db.transaction((tx) => recordPayment(tx, input));
    expect(second.id).toBe(first.id);
    expect(second.nomorKuitansi).toBe(first.nomorKuitansi);
  });

  it('detaches a cancelled payment from an unsubmitted deposit without changing other linked payments', async () => {
    const paymentInput = {
      pelangganId: ids.pelanggan,
      nominal: 1000n,
      metode: PembayaranMetode.TUNAI,
      referensi: null,
      dicatatPada: new Date('2026-12-15T02:00:00Z'),
      dicatatOleh: ids.user,
      isFieldOfficer: false,
    };
    const first = await db.transaction((tx) =>
      recordPayment(tx, { ...paymentInput, idempotencyKey: `it-${randomUUID()}-draft-a` })
    );
    const second = await db.transaction((tx) =>
      recordPayment(tx, { ...paymentInput, idempotencyKey: `it-${randomUUID()}-draft-b` })
    );

    const [deposit] = await db
      .insert(schema.setoran)
      .values({
        nomorSetoran: `IT-STR-${randomUUID().slice(0, 8)}`,
        petugasId: ids.user,
        periode: '2026-12',
        totalNominal: 2000n,
        totalDisetor: null,
        status: SetoranStatus.DIAJUKAN,
        disetorPada: new Date(),
      })
      .returning({ id: schema.setoran.id });
    await db.insert(schema.setoranPembayaran).values([
      { setoranId: deposit.id, pembayaranId: first.id, nominal: 1000n },
      { setoranId: deposit.id, pembayaranId: second.id, nominal: 1000n },
    ]);

    const result = await db.transaction((tx) =>
      detachPaymentFromDraftSetoran(tx, {
        pembayaranId: first.id,
        nominal: 1000n,
        userId: ids.user,
        alasan: 'Pembayaran salah catat.',
      })
    );

    expect(result).toEqual({
      setoranId: deposit.id,
      nomorSetoran: expect.stringMatching(/^IT-STR-/),
      totalNominalSisa: 1000n,
    });
    const [remainingDeposit] = await db
      .select({ totalNominal: schema.setoran.totalNominal })
      .from(schema.setoran)
      .where(eq(schema.setoran.id, deposit.id));
    expect(remainingDeposit.totalNominal).toBe(1000n);

    const remainingLinks = await db
      .select({ pembayaranId: schema.setoranPembayaran.pembayaranId })
      .from(schema.setoranPembayaran)
      .where(eq(schema.setoranPembayaran.setoranId, deposit.id));
    expect(remainingLinks).toEqual([{ pembayaranId: second.id }]);
  });
});

describe('cron jobs idempotency (AGENTS.md 5.4)', () => {
  it('markTunggakan is idempotent: second run creates no new tunggakan', async () => {
    await db.insert(schema.tagihan).values({
      nomorTagihan: `IT-OVD-${ids.tagihan.slice(0, 8)}`,
      pelangganId: ids.pelanggan,
      tarifId: ids.tarif,
      periode: '2099-11',
      nominal: 50000n,
      dibayar: 0n,
      jatuhTempo: new Date('2020-01-01T00:00:00Z'),
      status: TagihanStatus.TERBIT,
    });
    const first = await markTunggakan(db);
    const second = await markTunggakan(db);
    expect(first.jumlahDiproses).toBeGreaterThanOrEqual(1);
    expect(second.jumlahDiproses).toBe(0);
  });
});
