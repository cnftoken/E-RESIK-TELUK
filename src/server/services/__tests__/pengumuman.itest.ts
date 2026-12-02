import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PengumumanJenis } from '@/lib/domain';
import {
  archivePengumuman,
  createPengumuman,
  listPortalPengumuman,
  publishPengumuman,
} from '@/server/services/pengumuman';

const connectionString = process.env.CHECK_DATABASE_URL;
if (!connectionString) {
  throw new Error('CHECK_DATABASE_URL wajib diisi untuk test integrasi pengumuman (FR-PGM).');
}

const pool = new Pool({ connectionString, max: 2 });

async function reset(): Promise<void> {
  await pool.query('TRUNCATE public."pengumuman" RESTART IDENTITY CASCADE');
}

beforeAll(async () => {
  await reset();
});

afterAll(async () => {
  await reset();
  await pool.end();
});

describe('listPortalPengumuman (FR-PGM-01 publikasi manual WIB)', () => {
  it('hanya menampilkan pengumuman yang sudah diterbitkan dan belum diarsipkan', async () => {
    const id = await createPengumuman({
      judul: 'Jadwal',
      konten: 'Konten',
      jenis: PengumumanJenis.UMUM,
    });

    const terbit = new Date('2026-01-01T00:00:00+07:00');
    await publishPengumuman(id, terbit);

    const sebelum = await listPortalPengumuman(new Date('2025-12-31T23:59:00+07:00'));
    expect(sebelum.some((row) => row.id === id)).toBe(false);

    const sesudah = await listPortalPengumuman(new Date('2026-01-01T00:01:00+07:00'));
    expect(sesudah.some((row) => row.id === id)).toBe(true);
  });

  it('mengarsipkan pengumuman sehingga tidak tampil di portal (FR-PGM-02)', async () => {
    const id = await createPengumuman({
      judul: 'Arsip',
      konten: 'Konten',
      jenis: PengumumanJenis.UMUM,
    });
    await publishPengumuman(id, new Date('2026-01-01T00:00:00+07:00'));
    await archivePengumuman(id);

    const portal = await listPortalPengumuman(new Date('2026-01-02T00:00:00+07:00'));
    expect(portal.some((row) => row.id === id)).toBe(false);
  });
});
