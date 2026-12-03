'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getServerSession } from '@/lib/auth-server';
import { KeluhanKategori, KeluhanStatus, UserRole } from '@/lib/domain';
import { getKeluhanCategories, getUserWilayahId, isFieldOfficer } from '@/server/auth/page-access';
import { createKeluhan, processKeluhan } from '@/server/services/keluhan';
import { getPelangganIdForUser } from '@/server/services/portal-warga';

const createSchema = z.object({
  pelangganId: z.string().uuid(),
  judul: z.string().min(1).max(255),
  deskripsi: z.string().min(1).max(5000),
  kategori: z.nativeEnum(KeluhanKategori),
});

const processSchema = z.object({
  status: z.nativeEnum(KeluhanStatus),
  catatanPenanganan: z.string().max(2000).optional().nullable(),
});

export async function createKeluhanAction(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user) {
    return { error: 'Belum masuk' };
  }

  const isWarga = session.user.role === UserRole.WARGA;
  if (!isWarga) {
    return { error: 'Pengurus memproses keluhan yang masuk, bukan membuat tiket warga.' };
  }

  const linkedPelangganId = isWarga ? await getPelangganIdForUser(session.user.id) : null;
  if (isWarga && !linkedPelangganId) {
    return { error: 'Akun warga belum tertaut ke data pelanggan' };
  }

  const parsed = createSchema.safeParse({
    pelangganId: isWarga ? linkedPelangganId : formData.get('pelangganId'),
    judul: formData.get('judul'),
    deskripsi: formData.get('deskripsi'),
    kategori: formData.get('kategori'),
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }
  let id: string;
  try {
    const wilayahId = getUserWilayahId(session.user) ?? undefined;
    if (isFieldOfficer(session.user) && !wilayahId) {
      return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
    }
    ({ id } = await createKeluhan(parsed.data, session.user.id, wilayahId));
  } catch {
    return { error: 'Gagal menyimpan keluhan' };
  }

  revalidatePath('/keluhan');
  revalidatePath('/portal');
  redirect(`/keluhan/${id}`);
}

export async function processKeluhanAction(id: string, formData: FormData): Promise<void> {
  const session = await getServerSession();
  if (!session?.user) {
    redirect('/dashboard');
  }
  const allowedCategories = getKeluhanCategories(session.user);
  if (allowedCategories.length === 0) {
    redirect('/dashboard');
  }

  const parsed = processSchema.safeParse({
    status: formData.get('status'),
    catatanPenanganan: formData.get('catatanPenanganan') || null,
  });

  if (!parsed.success) {
    redirect(`/keluhan/${id}?error=invalid`);
  }

  const wilayahId = getUserWilayahId(session.user) ?? undefined;
  if (isFieldOfficer(session.user) && !wilayahId) {
    redirect('/dashboard');
  }

  try {
    await processKeluhan(
      id,
      { ...parsed.data, ditanganiOleh: session.user.id },
      session.user.id,
      wilayahId,
      allowedCategories
    );
  } catch {
    redirect(`/keluhan/${id}?error=process`);
  }

  revalidatePath('/keluhan');
  revalidatePath(`/keluhan/${id}`);
  redirect(`/keluhan/${id}`);
}
