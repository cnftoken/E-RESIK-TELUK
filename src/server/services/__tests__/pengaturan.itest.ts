import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '@/db';
import { auditLog, settings, users } from '@/db/schema';
import {
  DEFAULT_PENGATURAN,
  getPengaturanUmum,
  updatePengaturanUmum,
} from '@/server/services/pengaturan';

const actorId = randomUUID();
let originalValue: string | null = null;

beforeAll(async () => {
  const [current] = await db
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, 'umum'))
    .limit(1);
  originalValue = current?.value ?? null;
  await db.insert(users).values({
    id: actorId,
    email: `pengaturan-${actorId}@example.test`,
    name: 'Admin Pengaturan Uji',
    role: 'sekretaris',
  });
});

afterAll(async () => {
  if (originalValue === null) {
    await db.delete(settings).where(eq(settings.key, 'umum'));
  } else {
    await db
      .update(settings)
      .set({ value: originalValue, updatedAt: new Date() })
      .where(eq(settings.key, 'umum'));
  }
  await db.delete(users).where(eq(users.id, actorId));
});

describe('FR-SYS-01 pengaturan umum', () => {
  it('memakai nilai default BR-05, BR-06, dan BR-11', async () => {
    expect(DEFAULT_PENGATURAN.tanggalJatuhTempo).toBe(10);
    expect(DEFAULT_PENGATURAN.dendaAktif).toBe(false);
    expect(DEFAULT_PENGATURAN.ambangPersetujuanPembatalan).toBe('500000');
    const value = await getPengaturanUmum();
    expect(value.tanggalJatuhTempo).toBeGreaterThanOrEqual(1);
    expect(value.tanggalJatuhTempo).toBeLessThanOrEqual(31);
  });

  it('FR-SYS-01, BR-17: menyimpan perubahan dan mencatat nilai lama serta baru', async () => {
    const next = {
      ...DEFAULT_PENGATURAN,
      namaKelurahan: 'Kelurahan Teluk Uji',
      alamat: 'Jalan Pengujian Nomor 1',
      tanggalJatuhTempo: 12,
      nomorRekening: '1234567890',
      penandaTanganNama: 'Ketua Uji',
      penandaTanganJabatan: 'Ketua',
    };

    await updatePengaturanUmum(actorId, next, 'Penyesuaian pengaturan pada pengujian integrasi.');

    const saved = await getPengaturanUmum();
    const [audit] = await db.select().from(auditLog).where(eq(auditLog.userId, actorId)).limit(1);

    expect(saved).toMatchObject(next);
    expect(audit.action).toBe('PENGATURAN_UMUM_UPDATE');
    expect(audit.entity).toBe('settings');
    expect(audit.entityId).toBe('umum');
    expect(JSON.parse(audit.oldData ?? '{}')).toBeDefined();
    expect(JSON.parse(audit.newData ?? '{}')).toMatchObject({
      namaKelurahan: 'Kelurahan Teluk Uji',
      tanggalJatuhTempo: 12,
      alasanPerubahan: 'Penyesuaian pengaturan pada pengujian integrasi.',
      nomorRekening: '••••7890',
    });
  });

  it('mempertahankan pengaturan denda yang konsisten', async () => {
    await expect(
      updatePengaturanUmum(
        actorId,
        {
          ...DEFAULT_PENGATURAN,
          dendaAktif: true,
          dendaPerPeriode: '10000',
          dendaMaksimum: '5000',
        },
        'Pengujian validasi nominal denda yang tidak konsisten.'
      )
    ).rejects.toThrow();
  });
});
