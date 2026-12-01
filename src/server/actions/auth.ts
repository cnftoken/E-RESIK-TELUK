'use server';

import { z } from 'zod';

import { auth } from '@/lib/auth';
import { getServerSession } from '@/lib/auth-server';
import { Permission, UserRole, hasPermission } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';

const loginSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
});

export async function masukAction(email: string, password: string) {
  const parsed = loginSchema.safeParse({ email, password });
  if (!parsed.success) {
    return { success: false, error: 'Email atau kata sandi salah' };
  }

  try {
    const result = await auth.api.signInEmail({
      body: {
        email: parsed.data.email,
        password: parsed.data.password,
      },
      headers: {},
    });

    if (result?.token) {
      return { success: true };
    }
    return { success: false, error: 'Email atau kata sandi salah' };
  } catch {
    return { success: false, error: 'Email atau kata sandi salah' };
  }
}

const inviteSchema = z.object({
  email: z.string().email('Email tidak valid'),
  role: z.nativeEnum(UserRole),
  wilayahId: z.string().uuid().optional().nullable(),
});

export async function inviteUserAction(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PENGGUNA_KELOLA)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = inviteSchema.safeParse({
    email: formData.get('email'),
    role: formData.get('role'),
    wilayahId: formData.get('wilayahId') || null,
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  try {
    const tempPassword = `${Math.random().toString(36).slice(-12)}Aa1!`;

    await auth.api.signUpEmail({
      body: {
        email: parsed.data.email,
        password: tempPassword,
        name: parsed.data.email.split('@')[0],
      },
      headers: {},
    });

    return { success: `Undangan berhasil dibuat untuk ${parsed.data.email}` };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal membuat undangan' };
  }
}

const forgotPasswordSchema = z.object({
  email: z.string().email('Email tidak valid'),
});

export async function sendResetPasswordAction(formData: FormData) {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get('email'),
  });

  if (!parsed.success) {
    return { error: 'Email tidak valid' };
  }

  try {
    await auth.api.requestPasswordReset({
      body: {
        email: parsed.data.email,
        redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/reset-password`,
      },
      headers: {},
    });

    return { success: 'Instruksi reset kata sandi telah dikirim ke email Anda' };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal mengirim instruksi reset' };
  }
}

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token wajib diisi'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter'),
});

export async function resetPasswordAction(formData: FormData) {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get('token'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  try {
    await auth.api.resetPassword({
      body: {
        token: parsed.data.token,
        newPassword: parsed.data.password,
      },
      headers: {},
    });

    return { success: 'Kata sandi berhasil diubah' };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal mengubah kata sandi' };
  }
}
