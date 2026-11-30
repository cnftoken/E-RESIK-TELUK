'use server';

import { headers } from 'next/headers';

import { auth } from '@/lib/auth';
import {
  assertLoginAllowed,
  recordLoginFailure,
  recordLoginSuccess,
} from '@/server/services/login';

export interface MasukResult {
  success: boolean;
  error?: string;
}

export async function masukAction(email: string, password: string): Promise<MasukResult> {
  const normalizedEmail = email.trim().toLowerCase();

  const check = await assertLoginAllowed(normalizedEmail);
  if (!check.allowed) {
    if (check.reason === 'locked') {
      return { success: false, error: 'Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit.' };
    }
    return { success: false, error: 'Akun tidak aktif. Hubungi Sekretaris.' };
  }

  try {
    await auth.api.signInEmail({
      body: { email: normalizedEmail, password },
      headers: await headers(),
    });
  } catch {
    await recordLoginFailure(normalizedEmail);
    return { success: false, error: 'Email atau kata sandi salah' };
  }

  await recordLoginSuccess(normalizedEmail);
  return { success: true };
}
