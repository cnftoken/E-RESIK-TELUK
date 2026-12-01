'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { getServerSession } from '@/lib/auth-server';
import { Permission } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import {
  createKategori,
  deleteKategori,
  listKategori,
  updateKategori,
  getKategoriById,
} from '@/server/services/kategori';

const kategoriSchema = z.object({
  kode: z.string().trim().min(1, 'Kode wajib diisi').max(20),
  nama: z.string().trim().min(1, 'Nama wajib diisi').max(100),
  deskripsi: z.string().trim().max(500).optional().nullable(),
  isActive: z.boolean(),
});

function isAuthorized(sessionUser: { role: string }): boolean {
  return userHasPermission(sessionUser, Permission.WILAYAH_KELOLA);
}

export async function createKategoriAction(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = kategoriSchema.safeParse({
    kode: formData.get('kode'),
    nama: formData.get('nama'),
    deskripsi: formData.get('deskripsi') || null,
    isActive: formData.get('isActive') === 'true',
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  try {
    await createKategori(
      { ...parsed.data, deskripsi: parsed.data.deskripsi ?? null },
      session.user.id
    );
    revalidatePath('/kategori');
    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal membuat kategori' };
  }
}

export async function updateKategoriAction(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = kategoriSchema.safeParse({
    kode: formData.get('kode'),
    nama: formData.get('nama'),
    deskripsi: formData.get('deskripsi') || null,
    isActive: formData.get('isActive') === 'true',
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  try {
    await updateKategori(id, parsed.data, session.user.id);
    revalidatePath('/kategori');
    revalidatePath(`/kategori/${id}`);
    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal memperbarui kategori' };
  }
}

export async function deleteKategoriAction(id: string) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  try {
    await deleteKategori(id, session.user.id);
    revalidatePath('/kategori');
    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal menghapus kategori' };
  }
}

export async function getKategoriListAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  isActive?: boolean;
}) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return { rows: [], total: 0 };
  }

  return listKategori(params);
}

export async function getKategoriDetailAction(id: string) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return null;
  }

  return getKategoriById(id);
}
