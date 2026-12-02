'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { getServerSession } from '@/lib/auth-server';
import { Permission, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { generateTagihanForPeriod } from '@/server/services/tagihan';
import { createTagihanDraft, publishTagihan, cancelTagihan } from '@/server/services/tagihan';

const generateTagihanSchema = z.object({
  periode: z.string().regex(/^\d{4}-\d{2}$/),
  jatuhTempo: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  wilayahId: z.string().uuid().optional().nullable(),
  kategoriId: z.string().uuid().optional().nullable(),
});

export async function generateTagihan(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TAGIHAN_GENERATE)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = generateTagihanSchema.safeParse({
    periode: formData.get('periode'),
    jatuhTempo: formData.get('jatuhTempo') || undefined,
    wilayahId: formData.get('wilayahId') || null,
    kategoriId: formData.get('kategoriId') || null,
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  const { periode, jatuhTempo, wilayahId, kategoriId } = parsed.data;
  const isFeeOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const assignedWilayahId = isFeeOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFeeOfficer && !assignedWilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  try {
    const result = await generateTagihanForPeriod({
      periode,
      jatuhTempo,
      wilayahId: assignedWilayahId ?? wilayahId,
      kategoriId,
      actorId: session.user.id,
    });

    revalidatePath('/tagihan');
    revalidatePath('/dashboard');

    if ('error' in result) {
      return { error: result.message };
    }

    return { success: result.message };
  } catch {
    return { error: 'Gagal generate tagihan' };
  }
}

const createDraftSchema = z.object({
  pelangganId: z.string().uuid('Pelanggan wajib dipilih'),
  tarifId: z.string().uuid('Tarif wajib dipilih'),
  periode: z.string().regex(/^\d{4}-\d{2}$/),
  nominal: z.string().transform((val) => BigInt(val)),
  jatuhTempo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sumber: z.enum(['otomatis', 'manual', 'migrasi']).optional(),
});

export async function createTagihanDraftAction(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TAGIHAN_GENERATE)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = createDraftSchema.safeParse({
    pelangganId: formData.get('pelangganId'),
    tarifId: formData.get('tarifId'),
    periode: formData.get('periode'),
    nominal: formData.get('nominal'),
    jatuhTempo: formData.get('jatuhTempo'),
    sumber: formData.get('sumber') || 'manual',
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }
  const isFeeOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFeeOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFeeOfficer && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  try {
    await createTagihanDraft({
      ...parsed.data,
      jatuhTempo: new Date(parsed.data.jatuhTempo),
      actorId: session.user.id,
      wilayahId,
    });

    revalidatePath('/tagihan');
    revalidatePath('/dashboard');

    return { success: 'Tagihan draf berhasil dibuat' };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal membuat tagihan draf' };
  }
}

export async function publishTagihanAction(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TAGIHAN_TERBITKAN)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const id = formData.get('id');
  if (typeof id !== 'string') {
    return { error: 'ID tagihan tidak valid' };
  }
  const isFeeOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFeeOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFeeOfficer && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  try {
    await publishTagihan({ id, actorId: session.user.id, wilayahId });

    revalidatePath('/tagihan');
    revalidatePath('/dashboard');

    return { success: 'Tagihan berhasil diterbitkan' };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal menerbitkan tagihan' };
  }
}

const cancelSchema = z.object({
  alasan: z.string().trim().min(1, 'Alasan wajib diisi'),
});

export async function cancelTagihanAction(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TAGIHAN_BATALKAN)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const id = formData.get('id');
  const alasan = formData.get('alasan');

  const parsed = cancelSchema.safeParse({ alasan });
  if (!parsed.success) {
    return { error: 'Alasan wajib diisi' };
  }

  if (typeof id !== 'string') {
    return { error: 'ID tagihan tidak valid' };
  }

  try {
    await cancelTagihan({ id, alasan: parsed.data.alasan, actorId: session.user.id });

    revalidatePath('/tagihan');
    revalidatePath('/dashboard');

    return { success: 'Tagihan berhasil dibatalkan' };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal membatalkan tagihan' };
  }
}
