'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';

import { getServerSession } from '@/lib/auth-server';
import { PendaftaranWargaStatus, Permission } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import {
  listPendingResidentRegistrations,
  reviewResidentRegistration,
  submitResidentRegistration,
} from '@/server/services/registration';

const registrationSchema = z
  .object({
    name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(255),
    email: z
      .string()
      .trim()
      .email('Email tidak valid')
      .max(255)
      .transform((value) => value.toLowerCase()),
    password: z.string().min(8, 'Kata sandi minimal 8 karakter').max(128),
    confirmPassword: z.string(),
    kategoriId: z.uuid('Kategori wajib dipilih'),
    nomorPelanggan: z
      .string()
      .trim()
      .max(20)
      .transform((value) => value.toUpperCase())
      .optional(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Konfirmasi kata sandi tidak cocok',
    path: ['confirmPassword'],
  });

export async function registerWargaAction(
  formData: FormData
): Promise<{ success: string } | { error: string }> {
  const session = await getServerSession();
  if (session?.user) {
    return { error: 'Keluar dari akun sebelum mengajukan pendaftaran warga' };
  }

  const parsed = registrationSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
    nomorPelanggan: formData.get('nomorPelanggan') || undefined,
    kategoriId: formData.get('kategoriId'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Data pendaftaran tidak valid' };
  }

  try {
    const result = await submitResidentRegistration(
      {
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
        ...(parsed.data.nomorPelanggan ? { nomorPelanggan: parsed.data.nomorPelanggan } : {}),
        kategoriId: parsed.data.kategoriId,
      },
      await headers()
    );
    if ('success' in result) revalidatePath('/pengguna');
    return result;
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'Pendaftaran tidak dapat diproses',
    };
  }
}

export async function listPendingWargaRegistrationsAction() {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PENGGUNA_KELOLA)) {
    return { error: 'Tidak berhak mengelola pendaftaran warga' } as const;
  }

  return { rows: await listPendingResidentRegistrations() } as const;
}

export async function reviewWargaRegistrationAction(
  requestId: string,
  decision: PendaftaranWargaStatus.APPROVED | PendaftaranWargaStatus.REJECTED
): Promise<{ success: true } | { error: string }> {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PENGGUNA_KELOLA)) {
    return { error: 'Tidak berhak mengelola pendaftaran warga' };
  }

  const parsedId = z.uuid().safeParse(requestId);
  if (
    !parsedId.success ||
    ![PendaftaranWargaStatus.APPROVED, PendaftaranWargaStatus.REJECTED].includes(decision)
  ) {
    return { error: 'Permohonan tidak valid' };
  }

  try {
    await reviewResidentRegistration(parsedId.data, decision, session.user.id, session.user.role);
    revalidatePath('/pengguna');
    revalidatePath('/portal');
    return { success: true };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'Gagal memproses pendaftaran warga',
    };
  }
}
