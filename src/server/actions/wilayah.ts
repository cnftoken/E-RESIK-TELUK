'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { getServerSession } from '@/lib/auth-server';
import { Permission } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import {
  createWilayah,
  deleteWilayah,
  listWilayah,
  updateWilayah,
  getWilayahById,
} from '@/server/services/wilayah';

const wilayahSchema = z.object({
  kode: z.string().trim().min(1, 'Kode wajib diisi').max(50),
  nama: z.string().trim().min(1, 'Nama wajib diisi').max(100),
  parentId: z.string().uuid().optional().nullable(),
  level: z.coerce.number().int().min(1).max(3),
  isActive: z.boolean(),
});

function isAuthorized(sessionUser: { role: string }): boolean {
  return userHasPermission(sessionUser, Permission.WILAYAH_KELOLA);
}

export async function createWilayahAction(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = wilayahSchema.safeParse({
    kode: formData.get('kode'),
    nama: formData.get('nama'),
    parentId: formData.get('parentId') || null,
    level: formData.get('level'),
    isActive: formData.get('isActive') === 'true',
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  try {
    await createWilayah(
      { ...parsed.data, parentId: parsed.data.parentId ?? null },
      session.user.id
    );
    revalidatePath('/wilayah');
    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal membuat wilayah' };
  }
}

export async function updateWilayahAction(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = wilayahSchema.safeParse({
    kode: formData.get('kode'),
    nama: formData.get('nama'),
    parentId: formData.get('parentId') || null,
    level: formData.get('level'),
    isActive: formData.get('isActive') === 'true',
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  try {
    await updateWilayah(id, parsed.data, session.user.id);
    revalidatePath('/wilayah');
    revalidatePath(`/wilayah/${id}`);
    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal memperbarui wilayah' };
  }
}

export async function deleteWilayahAction(id: string) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  try {
    await deleteWilayah(id, session.user.id);
    revalidatePath('/wilayah');
    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal menghapus wilayah' };
  }
}

export async function getWilayahListAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  level?: number;
  isActive?: boolean;
  parentId?: string | null;
}) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return { rows: [], total: 0 };
  }

  return listWilayah(params);
}

export async function getWilayahDetailAction(id: string) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return null;
  }

  return getWilayahById(id);
}
