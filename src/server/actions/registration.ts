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
    nik: z
      .string()
      .trim()
      .regex(/^\d{16}$/, 'NIK harus 16 digit'),
    alamat: z.string().trim().min(3, 'Alamat wajib diisi').max(1000),
    rt: z.string().trim().min(1, 'RT wajib diisi').max(10),
    rw: z.string().trim().min(1, 'RW wajib diisi').max(10),
    wilayahId: z.uuid('Wilayah wajib dipilih'),
    kategoriId: z.uuid('Kategori pelanggan wajib dipilih'),
    noTelp: z
      .string()
      .trim()
      .regex(/^08\d{8,11}$/, 'Nomor telepon harus diawali 08 dan berisi 10–13 digit'),
    email: z
      .string()
      .trim()
      .email('Email tidak valid')
      .max(255)
      .transform((value) => value.toLowerCase()),
    password: z.string().min(8, 'Password minimal 8 karakter').max(128),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Konfirmasi password tidak cocok',
    path: ['confirmPassword'],
  });

export async function registerWargaAction(
  formData: FormData
): Promise<{ success: string } | { error: string }> {
  if ((await getServerSession())?.user) return { error: 'Keluar dari akun sebelum mendaftar.' };
  const parsed = registrationSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? 'Data pendaftaran tidak valid.' };

  try {
    const input = {
      name: parsed.data.name,
      nik: parsed.data.nik,
      alamat: parsed.data.alamat,
      rt: parsed.data.rt,
      rw: parsed.data.rw,
      wilayahId: parsed.data.wilayahId,
      kategoriId: parsed.data.kategoriId,
      noTelp: parsed.data.noTelp,
      email: parsed.data.email,
      password: parsed.data.password,
    };
    const result = await submitResidentRegistration(input, await headers());
    if ('success' in result) {
      revalidatePath('/pengguna');
      revalidatePath('/pelanggan');
    }
    return result;
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Pendaftaran tidak dapat diproses.' };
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
    return { error: error instanceof Error ? error.message : 'Gagal memproses pendaftaran warga' };
  }
}
