'use server';

import { z } from 'zod';

import { createInitialAdmin } from '@/server/services/initial-admin-setup';

export interface InitialAdminSetupState {
  error?: string;
  success?: boolean;
}

const setupSchema = z
  .object({
    name: z.string().trim().min(1, 'Nama wajib diisi').max(255, 'Nama terlalu panjang'),
    email: z.string().trim().email('Email tidak valid').max(255, 'Email terlalu panjang'),
    password: z
      .string()
      .min(12, 'Kata sandi minimal 12 karakter')
      .max(128, 'Kata sandi maksimal 128 karakter'),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Konfirmasi kata sandi tidak cocok',
    path: ['confirmPassword'],
  });

export async function createInitialAdminAction(
  _previousState: InitialAdminSetupState,
  formData: FormData
): Promise<InitialAdminSetupState> {
  const parsed = setupSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Data setup tidak valid' };
  }

  const created = await createInitialAdmin({
    name: parsed.data.name,
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password,
  });

  return created
    ? { success: true }
    : { error: 'Setup sudah ditutup karena akun pengguna telah terdaftar.' };
}
