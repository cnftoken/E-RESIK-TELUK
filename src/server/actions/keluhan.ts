'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getServerSession } from '@/lib/auth-server';
import { KeluhanStatus, Permission, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { createKeluhan, processKeluhan } from '@/server/services/keluhan';
import { getPelangganIdForUser } from '@/server/services/portal-warga';

const createSchema = z.object({
  pelangganId: z.string().uuid(),
  judul: z.string().min(1).max(255),
  deskripsi: z.string().min(1),
});

const processSchema = z.object({
  status: z.nativeEnum(KeluhanStatus),
  ditanganiOleh: z.string().uuid(),
  catatanPenanganan: z.string().max(2000).optional().nullable(),
});

export async function createKeluhanAction(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user) {
    return { error: 'Belum masuk' };
  }

  const isWarga = session.user.role === UserRole.WARGA;
  if (!isWarga && !userHasPermission(session.user, Permission.KELUAHAN_PROSES)) {
    return { error: 'Tidak berhak mengajukan keluhan' };
  }

  const linkedPelangganId = isWarga ? await getPelangganIdForUser(session.user.id) : null;
  if (isWarga && !linkedPelangganId) {
    return { error: 'Akun warga belum tertaut ke data pelanggan' };
  }

  const parsed = createSchema.safeParse({
    pelangganId: isWarga ? linkedPelangganId : formData.get('pelangganId'),
    judul: formData.get('judul'),
    deskripsi: formData.get('deskripsi'),
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  let id: string;
  try {
    const wilayahId =
      session.user.role === UserRole.SEKSI_OPERASIONAL
        ? (session.user.wilayahId ?? undefined)
        : undefined;
    if (session.user.role === UserRole.SEKSI_OPERASIONAL && !wilayahId) {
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
  if (!session?.user || !userHasPermission(session.user, Permission.KELUAHAN_PROSES)) {
    redirect('/dashboard');
  }

  const parsed = processSchema.safeParse({
    status: formData.get('status'),
    ditanganiOleh: formData.get('ditanganiOleh'),
    catatanPenanganan: formData.get('catatanPenanganan') || null,
  });

  if (!parsed.success) {
    redirect(`/keluhan/${id}?error=invalid`);
  }

  const wilayahId =
    session.user.role === UserRole.SEKSI_OPERASIONAL
      ? (session.user.wilayahId ?? undefined)
      : undefined;
  if (session.user.role === UserRole.SEKSI_OPERASIONAL && !wilayahId) {
    redirect('/dashboard');
  }

  try {
    await processKeluhan(id, parsed.data, session.user.id, wilayahId);
  } catch {
    redirect(`/keluhan/${id}?error=process`);
  }

  revalidatePath('/keluhan');
  revalidatePath(`/keluhan/${id}`);
  redirect(`/keluhan/${id}`);
}
