import { randomUUID } from 'node:crypto';

import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { KeluhanKategori, KeluhanStatus } from '@/lib/domain';
import { createKeluhan, getKeluhan, processKeluhan } from '@/server/services/keluhan';

const connectionString = process.env.CHECK_DATABASE_URL;
if (!connectionString) {
  throw new Error('CHECK_DATABASE_URL wajib diisi untuk test integrasi keluhan (FR-KLH).');
}

const pool = new Pool({ connectionString, max: 2 });
const actorId = randomUUID();
const pelangganId = randomUUID();
const wilayahId = randomUUID();
const kategoriId = randomUUID();

async function reset(): Promise<void> {
  await pool.query(
    'TRUNCATE public."keluhan", public."nomor_urut", public."outbox_notifikasi", public."audit_log", public."pelanggan", public."kategori", public."wilayah" RESTART IDENTITY CASCADE'
  );
}

beforeAll(async () => {
  await reset();
  await pool.query('INSERT INTO wilayah (id, kode, nama) VALUES ($1, $2, $3)', [
    wilayahId,
    'IT-KL',
    'Wilayah Keluhan',
  ]);
  await pool.query('INSERT INTO kategori (id, kode, nama) VALUES ($1, $2, $3)', [
    kategoriId,
    'IT-KK',
    'Kategori Keluhan',
  ]);
  await pool.query(
    `INSERT INTO pelanggan (id, nomor_pelanggan, nama, nik_encrypted, nik_iv, nik_auth_tag, alamat, rt, rw, wilayah_id, kategori_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      pelangganId,
      `IT-KLP-${pelangganId.slice(0, 8)}`,
      'Pelanggan Keluhan',
      'x',
      'x',
      'x',
      'Alamat',
      '01',
      '01',
      wilayahId,
      kategoriId,
    ]
  );
});

afterAll(async () => {
  await reset();
  await pool.end();
});

describe('createKeluhan (FR-KLH-01 nomor tiket KLH-YYYY-NNNNNN)', () => {
  it('menerbitkan nomor tiket dan status baru tanpa membuat notifikasi otomatis', async () => {
    const { id, nomorTiket } = await createKeluhan(
      {
        pelangganId,
        judul: 'Jalan rusak',
        deskripsi: 'Detail',
        kategori: KeluhanKategori.UMUM_ADMINISTRASI,
      },
      actorId
    );

    expect(nomorTiket).toMatch(/^KLH-\d{4}-\d{6}$/);

    const row = await getKeluhan(id, undefined, [KeluhanKategori.UMUM_ADMINISTRASI]);
    expect(row?.status).toBe(KeluhanStatus.BARU);

    const outbox = await pool.query('SELECT count(*)::int AS c FROM outbox_notifikasi');
    expect(outbox.rows[0].c).toBe(0);
  });
});

describe('processKeluhan (FR-KLH-02 siklus status BR-23)', () => {
  it('mengubah status tanpa membuat notifikasi otomatis', async () => {
    const { id } = await createKeluhan(
      {
        pelangganId,
        judul: 'Lampu mati',
        deskripsi: 'Detail',
        kategori: KeluhanKategori.UMUM_ADMINISTRASI,
      },
      actorId
    );

    await processKeluhan(
      id,
      {
        status: KeluhanStatus.DIPROSES,
        ditanganiOleh: actorId,
        catatanPenanganan: 'Sedang ditindaklanjuti',
      },
      actorId,
      undefined,
      [KeluhanKategori.UMUM_ADMINISTRASI]
    );

    const row = await getKeluhan(id, undefined, [KeluhanKategori.UMUM_ADMINISTRASI]);
    expect(row?.status).toBe(KeluhanStatus.DIPROSES);
    expect(row?.ditanganiOleh).toBe(actorId);

    const outbox = await pool.query('SELECT count(*)::int AS c FROM outbox_notifikasi');
    expect(outbox.rows[0].c).toBe(0);
  });
});
