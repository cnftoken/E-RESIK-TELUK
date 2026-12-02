'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';

import { db } from '@/db';
import { pelanggan, sessions, users } from '@/db/schema';
import { auth } from '@/lib/auth';
import { getServerSession } from '@/lib/auth-server';
import { canManageUserRole, Permission, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { withAudit } from '@/server/services/audit';
import { setPenggunaActive } from '@/server/services/pengguna';

const userIdSchema = z.string().uuid();

export async function setPenggunaActiveAction(
  targetUserId: string,
  isActive: boolean
): Promise<{ success: true } | { error: string }> {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PENGGUNA_KELOLA)) {
    return { error: 'Tidak berhak mengelola pengguna' };
  }

  const parsedId = userIdSchema.safeParse(targetUserId);
  if (!parsedId.success || typeof isActive !== 'boolean') {
    return { error: 'Data pengguna tidak valid' };
  }

  try {
    await setPenggunaActive(parsedId.data, isActive, session.user.id, session.user.role);
    revalidatePath('/pengguna');
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Gagal memperbarui status pengguna' };
  }
}

export async function resetPasswordPelangganAction(
  targetUserId: string,
  newPassword: string,
  confirmPassword: string,
  identityVerified: boolean
): Promise<{ success: true } | { error: string }> {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PENGGUNA_KELOLA)) {
    return { error: 'Tidak berhak mereset password pelanggan' };
  }

  const parsed = z
    .object({
      targetUserId: userIdSchema,
      newPassword: z.string().min(8, 'Password minimal 8 karakter').max(128),
      confirmPassword: z.string(),
      identityVerified: z.literal(true, 'Verifikasi identitas pelanggan wajib dilakukan.'),
    })
    .refine((value) => value.newPassword === value.confirmPassword, {
      message: 'Konfirmasi password tidak cocok',
      path: ['confirmPassword'],
    })
    .safeParse({ targetUserId, newPassword, confirmPassword, identityVerified });
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? 'Data reset password tidak valid' };
  if (parsed.data.targetUserId === session.user.id) {
    return { error: 'Gunakan fitur ubah password untuk akun sendiri.' };
  }

  try {
    const [target] = await db
      .select({ id: users.id, role: users.role, email: users.email })
      .from(users)
      .innerJoin(pelanggan, eq(pelanggan.userId, users.id))
      .where(eq(users.id, parsed.data.targetUserId))
      .limit(1);

    if (!target || target.role !== UserRole.WARGA) {
      return { error: 'Akun pelanggan tidak ditemukan.' };
    }
    if (!canManageUserRole(session.user.role, target.role)) {
      return { error: 'Anda tidak berhak mereset password akun ini.' };
    }

    await auth.api.setUserPassword({
      body: { userId: target.id, newPassword: parsed.data.newPassword },
      headers: await headers(),
    });

    await db.transaction(async (tx) => {
      await tx.delete(sessions).where(eq(sessions.userId, target.id));
      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'PELANGGAN_RESET_PASSWORD',
        entitas: 'users',
        entitasId: target.id,
        dataBaru: {
          email: target.email,
          role: target.role,
          sessionsRevoked: true,
          identityVerified: true,
        },
      });
    });

    revalidatePath('/pengguna');
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Gagal mereset password pelanggan.' };
  }
}
