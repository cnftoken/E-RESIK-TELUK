'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { getServerSession } from '@/lib/auth-server';
import { Permission } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { linkResidentToCustomer, setPenggunaActive } from '@/server/services/pengguna';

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


export async function linkResidentCustomerAction(
  targetUserId: string,
  customerId: string
): Promise<{ success: true } | { error: string }> {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PENGGUNA_KELOLA)) {
    return { error: 'Tidak berhak mengelola pengguna' };
  }

  const parsed = z.object({ targetUserId: userIdSchema, customerId: userIdSchema }).safeParse({
    targetUserId,
    customerId,
  });
  if (!parsed.success) return { error: 'Data akun atau pelanggan tidak valid' };

  try {
    await linkResidentToCustomer(
      parsed.data.targetUserId,
      parsed.data.customerId,
      session.user.id,
      session.user.role
    );
    revalidatePath('/pengguna');
    revalidatePath('/portal');
    revalidatePath('/keluhan');
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Gagal menautkan akun warga' };
  }
}
