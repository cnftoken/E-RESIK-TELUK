import { eq } from 'drizzle-orm';

import { db } from '@/db';
import { sessions, users } from '@/db/schema';
import { Permission, UserRole, hasPermission } from '@/lib/domain';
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
        email: users.email,
        name: users.name,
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
