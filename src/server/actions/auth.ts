'use server';

import { createHash } from 'crypto';

import { addMinutes } from 'date-fns';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { userInvitation, users, outboxNotifikasi } from '@/db/schema';
import { auth } from '@/lib/auth';
import { getServerSession } from '@/lib/auth-server';
import { generateInvitationToken } from '@/lib/crypto';
import { Permission, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';

const inviteSchema = z.object({
  email: z.string().email('Email tidak valid'),
  role: z.nativeEnum(UserRole),
  wilayahId: z.string().uuid().optional().nullable(),
});

const INVITATION_EXPIRY_MINUTES = 60 * 24 * 7; // 7 days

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
    // Check if user already exists
    const existingUser = await db.query.users.findFirst({
      where: (table, { eq }) => eq(table.email, parsed.data.email),
    });
    if (existingUser) {
      return { error: 'Pengguna dengan email ini sudah terdaftar' };
    }

    // Check for existing pending invitation
    const existingInvitation = await db.query.userInvitation.findFirst({
      where: (table, { eq, and, isNull }) =>
        and(
          eq(table.email, parsed.data.email),
          isNull(table.acceptedAt),
          sql`${table.expiresAt} > now()`
        ),
    });
    if (existingInvitation) {
      return { error: 'Undangan untuk email ini sudah ada dan belum kedaluwarsa' };
    }

    // Generate cryptographic invitation token
    const { token, tokenHash } = generateInvitationToken();
    const expiresAt = addMinutes(new Date(), INVITATION_EXPIRY_MINUTES);

    // Store invitation in database
    await db.insert(userInvitation).values({
      email: parsed.data.email,
      role: parsed.data.role,
      wilayahId: parsed.data.wilayahId,
      tokenHash,
      invitedBy: session.user.id,
      expiresAt,
    });

    // Queue invitation email via outbox (actual delivery handled by cron)
    const invitationUrl = `${process.env.NEXT_PUBLIC_APP_URL}/invite/accept?token=${encodeURIComponent(token)}`;
    await db.insert(outboxNotifikasi).values({
      channel: 'email',
      recipient: parsed.data.email,
      subject: 'Undangan Bergabung E-RESIK-TELUK',
      body: `Anda diundang untuk bergabung dengan E-RESIK-TELUK sebagai ${parsed.data.role}.\n\nKlik tautan berikut untuk menerima undangan (berlaku 7 hari):\n${invitationUrl}\n\nJika Anda tidak mengharapkan undangan ini, abaikan email ini.`,
      status: 'pending',
    });

    return {
      success: `Undangan berhasil dibuat untuk ${parsed.data.email}. Email akan dikirim segera.`,
    };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal membuat undangan' };
  }
}

const acceptInvitationSchema = z.object({
  token: z.string().min(1, 'Token wajib diisi'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter'),
  name: z.string().min(1, 'Nama wajib diisi').max(255),
});

export async function acceptInvitationAction(formData: FormData) {
  const parsed = acceptInvitationSchema.safeParse({
    token: formData.get('token'),
    password: formData.get('password'),
    name: formData.get('name'),
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  try {
    // Find invitation by token hash
    const tokenHash = createHash('sha256').update(parsed.data.token).digest('base64');
    const invitation = await db.query.userInvitation.findFirst({
      where: (table, { eq }) => eq(table.tokenHash, tokenHash),
    });

    if (!invitation) {
      return { error: 'Undangan tidak valid atau sudah kedaluwarsa' };
    }

    if (invitation.acceptedAt) {
      return { error: 'Undangan sudah diterima' };
    }

    if (new Date(invitation.expiresAt) < new Date()) {
      return { error: 'Undangan sudah kedaluwarsa' };
    }

    // Create user account via Better Auth
    await auth.api.signUpEmail({
      body: {
        email: invitation.email,
        password: parsed.data.password,
        name: parsed.data.name,
      },
      headers: {},
    });

    // Get the created user to update role and wilayah
    const userResult = await db.query.users.findFirst({
      where: (table, { eq }) => eq(table.email, invitation.email),
    });
    if (!userResult) {
      return { error: 'Gagal membuat akun pengguna' };
    }

    // Update user with role and wilayah from invitation
    await db
      .update(userInvitation)
      .set({
        acceptedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(userInvitation.id, invitation.id));

    // Update the user's role and wilayah in the users table
    await db
      .update(users)
      .set({
        role: invitation.role,
        wilayahId: invitation.wilayahId,
        isActive: true,
        emailVerified: true,
        updatedAt: new Date(),
      })
      .where(eq(users.email, invitation.email));

    return { success: 'Undangan berhasil diterima. Anda dapat masuk sekarang.' };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal menerima undangan' };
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
