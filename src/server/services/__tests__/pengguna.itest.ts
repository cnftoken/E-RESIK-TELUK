import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '@/db';
import { auditLog, sessions, users } from '@/db/schema';
import { UserRole } from '@/lib/domain';
import { revokePenggunaSessions, setPenggunaActive } from '@/server/services/pengguna';

const actorId = randomUUID();
const targetId = randomUUID();
const sessionId = randomUUID();
const sessionToken = `test-session-${randomUUID()}`;

beforeAll(async () => {
  await db.insert(users).values([
    {
      id: actorId,
      email: `manager-${actorId}@example.test`,
      name: 'Sekretaris Uji',
      role: UserRole.SEKRETARIS,
    },
    {
      id: targetId,
      email: `target-${targetId}@example.test`,
      name: 'Pengguna Uji',
      role: UserRole.SEKSI_IURAN,
    },
  ]);
  await db.insert(sessions).values({
    id: sessionId,
    userId: targetId,
    token: sessionToken,
    expiresAt: new Date(Date.now() + 60_000),
  });
});

afterAll(async () => {
  await db.delete(sessions).where(eq(sessions.userId, targetId));
  await db.delete(users).where(eq(users.id, targetId));
  await db.delete(users).where(eq(users.id, actorId));
});

describe('setPenggunaActive (FR-AUT-05)', () => {
  it('menonaktifkan akun, mencabut seluruh sesi aktif, dan mencatat audit', async () => {
    await setPenggunaActive(targetId, false, actorId, UserRole.SEKRETARIS);

    const [updated] = await db.select().from(users).where(eq(users.id, targetId));
    const activeSessions = await db.select().from(sessions).where(eq(sessions.userId, targetId));
    const auditRows = await db.select().from(auditLog).where(eq(auditLog.entityId, targetId));

    expect(updated.isActive).toBe(false);
    expect(activeSessions).toHaveLength(0);
    expect(auditRows.some((row) => row.action === 'PENGGUNA_NONAKTIFKAN')).toBe(true);
  });

  it('menolak perubahan status tanpa permission pengelolaan pengguna', async () => {
    await expect(setPenggunaActive(targetId, true, actorId, UserRole.BENDAHARA)).rejects.toThrow(
      'Tidak berhak mengelola pengguna'
    );
  });

  it('menolak pengguna menonaktifkan akunnya sendiri', async () => {
    await expect(setPenggunaActive(actorId, false, actorId, UserRole.SEKRETARIS)).rejects.toThrow(
      'Akun sendiri tidak dapat dinonaktifkan'
    );
  });

  it('mengaktifkan kembali akun tanpa membuat sesi baru', async () => {
    await setPenggunaActive(targetId, true, actorId, UserRole.SEKRETARIS);

    const [updated] = await db.select().from(users).where(eq(users.id, targetId));
    const activeSessions = await db.select().from(sessions).where(eq(sessions.userId, targetId));

    expect(updated.isActive).toBe(true);
    expect(activeSessions).toHaveLength(0);
  });

  it('mencabut sesi akun yang didelegasikan dan mencatat audit', async () => {
    await db.insert(sessions).values({
      id: randomUUID(),
      userId: targetId,
      token: `test-session-${randomUUID()}`,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const revoked = await revokePenggunaSessions(targetId, actorId, UserRole.SEKRETARIS);
    const activeSessions = await db.select().from(sessions).where(eq(sessions.userId, targetId));
    const auditRows = await db.select().from(auditLog).where(eq(auditLog.entityId, targetId));

    expect(revoked).toBe(1);
    expect(activeSessions).toHaveLength(0);
    expect(auditRows.some((row) => row.action === 'PENGGUNA_CABUT_SESI')).toBe(true);
  });

  it('menolak pencabutan sesi akun di luar delegasi Sekretaris', async () => {
    await expect(
      revokePenggunaSessions(targetId, actorId, UserRole.BENDAHARA)
    ).rejects.toThrow('Tidak berhak mengelola pengguna');
  });

  it('menolak pencabutan sesi akun sendiri', async () => {
    await expect(
      revokePenggunaSessions(actorId, actorId, UserRole.SEKRETARIS)
    ).rejects.toThrow('Sesi akun sendiri tidak dapat dicabut dari manajemen pengguna');
  });
});
