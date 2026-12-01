import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '@/db';
import { auditLog, sessions, users } from '@/db/schema';
import { Permission, UserRole } from '@/lib/domain';
import { setPenggunaActive } from '@/server/services/pengguna';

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
  await db.delete(auditLog).where(eq(auditLog.userId, actorId));
  await db.delete(sessions).where(eq(sessions.userId, targetId));
  await db.delete(users).where(eq(users.id, targetId));
  await db.delete(users).where(eq(users.id, actorId));
});

describe('setPenggunaActive (FR-AUT-05)', () => {
  it('menonaktifkan akun, mencabut seluruh sesi aktif, dan mencatat audit', async () => {
    await setPenggunaActive(targetId, false, actorId, UserRole.SEKRETARIS);

    const [updated] = await db.select().from(users).where(eq(users.id, targetId));
    const activeSessions = await db.select().from(sessions).where(eq(sessions.userId, targetId));
    const auditRows = await db
      .select()
      .from(auditLog)
      .where(eq(auditLog.entityId, targetId));

    expect(updated.isActive).toBe(false);
    expect(activeSessions).toHaveLength(0);
    expect(auditRows.some((row) => row.action === 'PENGGUNA_NONAKTIFKAN')).toBe(true);
  });

  it('menolak perubahan status tanpa permission pengelolaan pengguna', async () => {
    await expect(
      setPenggunaActive(targetId, true, actorId, UserRole.BENDAHARA)
    ).rejects.toThrow('Tidak berhak mengelola pengguna');
  });

  it('menolak pengguna menonaktifkan akunnya sendiri', async () => {
    await expect(
      setPenggunaActive(actorId, false, actorId, UserRole.SEKRETARIS)
    ).rejects.toThrow('Akun sendiri tidak dapat dinonaktifkan');
  });

  it('mengaktifkan kembali akun tanpa membuat sesi baru', async () => {
    await setPenggunaActive(targetId, true, actorId, UserRole.SEKRETARIS);

    const [updated] = await db.select().from(users).where(eq(users.id, targetId));
    const activeSessions = await db.select().from(sessions).where(eq(sessions.userId, targetId));

    expect(updated.isActive).toBe(true);
    expect(activeSessions).toHaveLength(0);
  });
});
