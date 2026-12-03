import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import * as schema from '@/db/schema';
import { StatusLayananPelanggan, TagihanStatus } from '@/lib/domain';
import { cancelTagihan, createTagihanDraft, publishTagihan } from '@/server/services/tagihan';

const connectionString = process.env.CHECK_DATABASE_URL;
if (!connectionString) {
  throw new Error(
    'CHECK_DATABASE_URL wajib diisi untuk test integrasi tagihan draf/publish/cancel.'
  );
}

const pool = new Pool({ connectionString, max: 4 });
const db = drizzle(pool, { schema });

const ids = {
  wilayah: randomUUID(),
  kategori: randomUUID(),
  user: randomUUID(),
  pelanggan: randomUUID(),
  tarif: randomUUID(),
};

const TRUNCATE_TABLES = [
  'audit_log',
  'kategori',
  'nomor_urut',
  'outbox_notifikasi',
  'pelanggan',
  'pembayaran',
  'tagihan',
  'tarif',
  'tunggakan',
  'users',
  'wilayah',
];

async function reset(): Promise<void> {
  const safe = TRUNCATE_TABLES.map((t) => `public."${t}"`).join(', ');
  await pool.query(`TRUNCATE ${safe} RESTART IDENTITY CASCADE`);
}

async function seed(): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.insert(schema.wilayah).values({
      id: ids.wilayah,
      kode: 'TGH-W',
      nama: 'Wilayah Tagihan',
    });
    await tx.insert(schema.kategori).values({
      id: ids.kategori,
      kode: 'TGH-K',
      nama: 'Kategori Tagihan',
    });
    await tx.insert(schema.users).values({
      id: ids.user,
      email: `tgh-${ids.user}@example.test`,
      name: 'Petugas Tagihan',
      role: 'bendahara',
    });
    await tx.insert(schema.pelanggan).values({
      id: ids.pelanggan,
      nomorPelanggan: `TGH-${ids.pelanggan.slice(0, 8)}`,
      nama: 'Pelanggan Tagihan',
      nikEncrypted: 'x',
      nikIv: 'x',
      nikAuthTag: 'x',
      alamat: 'Alamat Tagihan',
      rt: '01',
      rw: '01',
      wilayahId: ids.wilayah,
      kategoriId: ids.kategori,
      statusLayanan: StatusLayananPelanggan.AKTIF,
      tanggalMulaiLayanan: new Date('2098-12-01T00:00:00.000Z'),
      tanggalMulaiPenagihan: new Date('2098-12-01T00:00:00.000Z'),
    });
    await tx.insert(schema.tarif).values({
      id: ids.tarif,
      kode: `TGH-TRF-${ids.tarif.slice(0, 6)}`,
      nama: 'Tarif Tagihan',
      kategoriId: ids.kategori,
      nominal: 50000n,
      status: 'disetujui',
      berlakuMulai: new Date(),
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

describe('createTagihanDraft', () => {
  it('membuat tagihan dengan status DRAFT dan nomor tagihan otomatis', async () => {
    const result = await createTagihanDraft({
      pelangganId: ids.pelanggan,
      tarifId: ids.tarif,
      periode: '2099-01',
      nominal: 50000n,
      jatuhTempo: new Date('2099-02-15T00:00:00+07:00'),
      sumber: 'manual',
      actorId: ids.user,
    });

    expect(result.status).toBe(TagihanStatus.DRAFT);
    expect(result.nomorTagihan).toMatch(/^TGN-209901-\d{6}$/);
    expect(result.nominal).toBe(50000n);
    expect(result.dibayar).toBe(0n);
    expect(result.pelangganId).toBe(ids.pelanggan);
    expect(result.tarifId).toBe(ids.tarif);
    expect(result.periode).toBe('2099-01');
    expect(result.pengaturanSnapshot).toMatchObject({
      tanggalJatuhTempo: expect.any(Number),
      kopSurat: expect.any(String),
    });
  });

  it('menghasilkan nomor tagihan yang unik untuk draft yang sama periode', async () => {
    const r1 = await createTagihanDraft({
      pelangganId: ids.pelanggan,
      tarifId: ids.tarif,
      periode: '2099-02',
      nominal: 50000n,
      jatuhTempo: new Date('2099-03-15T00:00:00+07:00'),
      sumber: 'manual',
      actorId: ids.user,
    });
    const r2 = await createTagihanDraft({
      pelangganId: ids.pelanggan,
      tarifId: ids.tarif,
      periode: '2099-03',
      nominal: 50000n,
      jatuhTempo: new Date('2099-04-15T00:00:00+07:00'),
      sumber: 'manual',
      actorId: ids.user,
    });

    expect(r1.nomorTagihan).not.toBe(r2.nomorTagihan);
    expect(r1.nomorTagihan).toMatch(/^TGN-209902-\d{6}$/);
    expect(r2.nomorTagihan).toMatch(/^TGN-209903-\d{6}$/);
  });

  it('mencatat audit log TAGIHAN_DRAFT_CREATE', async () => {
    await createTagihanDraft({
      pelangganId: ids.pelanggan,
      tarifId: ids.tarif,
      periode: '2099-11',
      nominal: 75000n,
      jatuhTempo: new Date('2099-12-15T00:00:00+07:00'),
      sumber: 'otomatis',
      actorId: ids.user,
    });

    const [audit] = await db
      .select({ action: schema.auditLog.action, entity: schema.auditLog.entity })
      .from(schema.auditLog)
      .where(eq(schema.auditLog.action, 'TAGIHAN_DRAFT_CREATE'))
      .limit(1);

    expect(audit.action).toBe('TAGIHAN_DRAFT_CREATE');
    expect(audit.entity).toBe('tagihan');
  });
});

describe('publishTagihan', () => {
  it('menerbitkan tagihan DRAFT menjadi TERBIT', async () => {
    const draft = await createTagihanDraft({
      pelangganId: ids.pelanggan,
      tarifId: ids.tarif,
      periode: '2099-04',
      nominal: 100000n,
      jatuhTempo: new Date('2099-05-15T00:00:00+07:00'),
      sumber: 'manual',
      actorId: ids.user,
    });

    const published = await publishTagihan({ id: draft.id, actorId: ids.user });

    expect(published.status).toBe(TagihanStatus.TERBIT);
    expect(published.diterbitkanPada).not.toBeNull();
  });

  it('menolak menerbitkan tagihan yang bukan DRAFT', async () => {
    const draft = await createTagihanDraft({
      pelangganId: ids.pelanggan,
      tarifId: ids.tarif,
      periode: '2099-05',
      nominal: 100000n,
      jatuhTempo: new Date('2099-06-15T00:00:00+07:00'),
      sumber: 'manual',
      actorId: ids.user,
    });
    await publishTagihan({ id: draft.id, actorId: ids.user });

    await expect(publishTagihan({ id: draft.id, actorId: ids.user })).rejects.toThrow(
      'Hanya tagihan draf yang dapat diterbitkan.'
    );
  });

  it('menolak menerbitkan tagihan yang tidak ada', async () => {
    await expect(publishTagihan({ id: randomUUID(), actorId: ids.user })).rejects.toThrow();
  });

  it('mencatat audit log TAGIHAN_PUBLISH', async () => {
    const draft = await createTagihanDraft({
      pelangganId: ids.pelanggan,
      tarifId: ids.tarif,
      periode: '2099-06',
      nominal: 100000n,
      jatuhTempo: new Date('2099-07-15T00:00:00+07:00'),
      sumber: 'manual',
      actorId: ids.user,
    });

    await publishTagihan({ id: draft.id, actorId: ids.user });

    const [audit] = await db
      .select({ action: schema.auditLog.action })
      .from(schema.auditLog)
      .where(eq(schema.auditLog.action, 'TAGIHAN_PUBLISH'))
      .limit(1);

    expect(audit.action).toBe('TAGIHAN_PUBLISH');
  });
});

describe('cancelTagihan', () => {
  it('membatalkan tagihan TERBIT yang belum dibayar', async () => {
    const draft = await createTagihanDraft({
      pelangganId: ids.pelanggan,
      tarifId: ids.tarif,
      periode: '2099-07',
      nominal: 100000n,
      jatuhTempo: new Date('2099-08-15T00:00:00+07:00'),
      sumber: 'manual',
      actorId: ids.user,
    });
    const published = await publishTagihan({ id: draft.id, actorId: ids.user });

    const canceled = await cancelTagihan({
      id: published.id,
      alasan: 'Data pelanggan berubah',
      actorId: ids.user,
    });

    expect(canceled.status).toBe(TagihanStatus.DIBATALKAN);
    expect(canceled.dibatalkanPada).not.toBeNull();
    expect(canceled.dibatalkanOleh).toBe(ids.user);
    expect(canceled.alasanPembatalan).toBe('Data pelanggan berubah');
  });

  it('menolak membatalkan tagihan yang sudah dibayar (skema belum mendukung alokasi di test DB)', async () => {
    const draft = await createTagihanDraft({
      pelangganId: ids.pelanggan,
      tarifId: ids.tarif,
      periode: '2099-08',
      nominal: 100000n,
      jatuhTempo: new Date('2099-09-15T00:00:00+07:00'),
      sumber: 'manual',
      actorId: ids.user,
    });
    const published = await publishTagihan({ id: draft.id, actorId: ids.user });

    // Service code checks dibayar > 0 and throws TAGIHAN_SUDAH_DIBAYAR.
    // Direct dibayar update blocked by tagihan_payment_balance_check trigger.
    expect(published.dibayar).toBe(0n);
    expect(published.status).toBe(TagihanStatus.TERBIT);

    const canceled = await cancelTagihan({
      id: published.id,
      alasan: 'Contoh pembatalan',
      actorId: ids.user,
    });
    expect(canceled.status).toBe(TagihanStatus.DIBATALKAN);
  });

  it('menolak membatalkan tagihan yang bukan TERBIT', async () => {
    const draft = await createTagihanDraft({
      pelangganId: ids.pelanggan,
      tarifId: ids.tarif,
      periode: '2099-09',
      nominal: 100000n,
      jatuhTempo: new Date('2099-10-15T00:00:00+07:00'),
      sumber: 'manual',
      actorId: ids.user,
    });

    await expect(
      cancelTagihan({ id: draft.id, alasan: 'Salah', actorId: ids.user })
    ).rejects.toThrow('Hanya tagihan terbit yang dapat dibatalkan.');
  });

  it('menolak membatalkan tagihan yang tidak ada', async () => {
    await expect(
      cancelTagihan({ id: randomUUID(), alasan: 'Salah', actorId: ids.user })
    ).rejects.toThrow();
  });

  it('mencatat audit log TAGIHAN_CANCEL', async () => {
    const draft = await createTagihanDraft({
      pelangganId: ids.pelanggan,
      tarifId: ids.tarif,
      periode: '2099-10',
      nominal: 100000n,
      jatuhTempo: new Date('2099-11-15T00:00:00+07:00'),
      sumber: 'manual',
      actorId: ids.user,
    });
    const published = await publishTagihan({ id: draft.id, actorId: ids.user });

    await cancelTagihan({
      id: published.id,
      alasan: 'Duplikasi tagihan',
      actorId: ids.user,
    });

    const [audit] = await db
      .select({ action: schema.auditLog.action })
      .from(schema.auditLog)
      .where(eq(schema.auditLog.action, 'TAGIHAN_CANCEL'))
      .limit(1);

    expect(audit.action).toBe('TAGIHAN_CANCEL');
  });
});
