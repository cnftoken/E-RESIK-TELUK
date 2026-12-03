import { eq } from 'drizzle-orm';

import { db } from '@/db';
import { sessions, users } from '@/db/schema';
import { canManageUserRole, Permission, UserRole, hasPermission } from '@/lib/domain';
import { withAudit } from '@/server/services/audit';

export async function setPenggunaActive(
  targetUserId: string,
  isActive: boolean,
  actorId: string,
  actorRole: string
): Promise<void> {
  if (!hasPermission(actorRole as UserRole, Permission.PENGGUNA_KELOLA)) {
    throw new Error('Tidak berhak mengelola pengguna');
  }
  if (targetUserId === actorId) {
    throw new Error('Akun sendiri tidak dapat dinonaktifkan');
  }

  await db.transaction(async (tx) => {
    const [current] = await tx
      .select({
        id: users.id,
        role: users.role,
        isActive: users.isActive,
      })
      .from(users)
      .where(eq(users.id, targetUserId))
      .for('update')
      .limit(1);

    if (!current) {
      throw new Error('Pengguna tidak ditemukan');
    }
    if (!canManageUserRole(actorRole, current.role as UserRole)) {
      throw new Error(
        'Sekretaris hanya dapat mengelola akun warga dan seksi iuran, operasional, atau penyuluhan.'
      );
    }
    if (current.isActive === isActive) return;
    await tx
      .update(users)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(users.id, targetUserId));

    if (!isActive) {
      await tx.delete(sessions).where(eq(sessions.userId, targetUserId));
    }

    await withAudit(tx, {
      userId: actorId,
      aksi: isActive ? 'PENGGUNA_AKTIFKAN' : 'PENGGUNA_NONAKTIFKAN',
      entitas: 'users',
      entitasId: targetUserId,
      dataLama: { ...current },
      dataBaru: { ...current, isActive },
    });
  });
}


export async function revokePenggunaSessions(
  targetUserId: string,
  actorId: string,
  actorRole: string
): Promise<number> {
  if (!hasPermission(actorRole as UserRole, Permission.PENGGUNA_KELOLA)) {
    throw new Error('Tidak berhak mengelola pengguna');
  }
  if (targetUserId === actorId) {
    throw new Error('Sesi akun sendiri tidak dapat dicabut dari manajemen pengguna');
  }

  return db.transaction(async (tx) => {
    const [target] = await tx
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.id, targetUserId))
      .for('update')
      .limit(1);

    if (!target) throw new Error('Pengguna tidak ditemukan');
    if (!canManageUserRole(actorRole, target.role as UserRole)) {
      throw new Error('Anda tidak berhak mencabut sesi akun ini');
    }

    const revoked = await tx
      .delete(sessions)
      .where(eq(sessions.userId, targetUserId))
      .returning({ id: sessions.id });

    await withAudit(tx, {
      userId: actorId,
      aksi: 'PENGGUNA_CABUT_SESI',
      entitas: 'users',
      entitasId: targetUserId,
      dataLama: { role: target.role, activeSessions: revoked.length },
      dataBaru: { role: target.role, activeSessions: 0 },
    });

    return revoked.length;
  });
}
