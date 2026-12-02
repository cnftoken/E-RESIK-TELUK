'use server';

import { createHash } from 'crypto';

import { addMinutes } from 'date-fns';
import { and, eq, isNull, lte, sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { pelanggan, sessions, userInvitation, users } from '@/db/schema';
import { auth } from '@/lib/auth';
import { getServerSession } from '@/lib/auth-server';
import { generateInvitationToken } from '@/lib/crypto';
import { canInviteRole, PendaftaranWargaStatus, Permission, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';

const inviteSchema = z.object({
  email: z.string().email('Email tidak valid'),
  role: z.nativeEnum(UserRole),
  wilayahId: z.string().uuid().optional().nullable(),
  pelangganId: z.string().uuid().optional().nullable(),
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
    pelangganId: formData.get('pelangganId') || null,
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }
  if (!canInviteRole(session.user.role, parsed.data.role)) {
    return { error: 'Peran tersebut hanya dapat ditetapkan oleh Ketua.' };
  }

  try {
    const pelangganId = parsed.data.pelangganId;
    if (parsed.data.role === UserRole.WARGA && !pelangganId) {
      return { error: 'Pilih pelanggan untuk akun warga' };
    }
    if (parsed.data.role !== UserRole.WARGA && pelangganId) {
      return { error: 'Akun pengurus tidak dapat ditautkan ke pelanggan' };
    }

    // Check if user already exists
    const existingUser = await db.query.users.findFirst({
      where: (table, { eq }) => eq(table.email, parsed.data.email),
    });
    if (existingUser) {
      return { error: 'Pengguna dengan email ini sudah terdaftar' };
    }

    const now = new Date();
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

    let wilayahId = parsed.data.wilayahId ?? null;
    if (pelangganId) {
      await db
        .delete(userInvitation)
        .where(
          and(
            eq(userInvitation.pelangganId, pelangganId),
            isNull(userInvitation.acceptedAt),
            lte(userInvitation.expiresAt, now)
          )
        );

      const customer = await db.query.pelanggan.findFirst({
        where: (table, { eq }) => eq(table.id, pelangganId),
      });
      if (!customer || customer.userId) {
        return { error: 'Pelanggan tidak tersedia untuk ditautkan' };
      }
      const pendingRegistration = await db.query.userRegistrationRequest.findFirst({
        where: (table, { eq, and }) =>
          and(eq(table.pelangganId, pelangganId), eq(table.status, PendaftaranWargaStatus.PENDING)),
        columns: { id: true },
      });
      if (pendingRegistration) {
        return { error: 'Pelanggan sedang menunggu persetujuan pendaftaran warga' };
      }

      const pendingCustomerInvitation = await db.query.userInvitation.findFirst({
        where: (table, { eq, isNull }) =>
          and(eq(table.pelangganId, pelangganId), isNull(table.acceptedAt)),
      });
      if (pendingCustomerInvitation) {
        return { error: 'Pelanggan sudah memiliki undangan yang belum diterima' };
      }
      wilayahId = customer.wilayahId;
    }

    // Generate cryptographic invitation token
    const { token, tokenHash } = generateInvitationToken();
    const expiresAt = addMinutes(now, INVITATION_EXPIRY_MINUTES);

    // Store invitation in database
    await db.insert(userInvitation).values({
      email: parsed.data.email,
      role: parsed.data.role,
      wilayahId,
      pelangganId: pelangganId ?? null,
      tokenHash,
      invitedBy: session.user.id,
      expiresAt,
    });

    const invitationUrl = `${process.env.NEXT_PUBLIC_APP_URL}/invite/accept?token=${encodeURIComponent(token)}`;

    return {
      success: `Undangan untuk ${parsed.data.email} berhasil dibuat. Bagikan tautan ini kepada penerima sebelum kedaluwarsa.`,
      invitationUrl,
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

    const [inviter] = await db
      .select({ role: users.role })
      .from(users)
      .where(eq(users.id, invitation.invitedBy))
      .limit(1);
    if (!inviter || !canInviteRole(inviter.role, invitation.role)) {
      return { error: 'Undangan tidak lagi memiliki otorisasi peran yang valid' };
    }

    if (invitation.role === UserRole.WARGA && !invitation.pelangganId) {
      return { error: 'Undangan warga tidak memiliki tautan pelanggan' };
    }

    const invitedCustomerId = invitation.pelangganId;
    if (invitedCustomerId) {
      const customer = await db.query.pelanggan.findFirst({
        where: (table, { eq }) => eq(table.id, invitedCustomerId),
      });
      if (!customer || customer.userId) {
        return { error: 'Pelanggan sudah tertaut ke akun lain' };
      }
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

    await db.transaction(async (tx) => {
      const [currentInvitation] = await tx
        .select()
        .from(userInvitation)
        .where(eq(userInvitation.id, invitation.id))
        .for('update');

      if (
        !currentInvitation ||
        currentInvitation.acceptedAt ||
        currentInvitation.expiresAt < new Date()
      ) {
        throw new Error('Undangan sudah digunakan atau kedaluwarsa');
      }

      if (currentInvitation.pelangganId) {
        const [linkedCustomer] = await tx
          .update(pelanggan)
          .set({ userId: userResult.id, updatedAt: new Date() })
          .where(and(eq(pelanggan.id, currentInvitation.pelangganId), isNull(pelanggan.userId)))
          .returning({ id: pelanggan.id });

        if (!linkedCustomer) {
          throw new Error('Pelanggan sudah tertaut ke akun lain');
        }
      }

      await tx.delete(sessions).where(eq(sessions.userId, userResult.id));
      await tx
        .update(users)
        .set({
          role: currentInvitation.role,
          wilayahId: currentInvitation.wilayahId,
          isActive: true,
          emailVerified: true,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userResult.id));

      await tx
        .update(userInvitation)
        .set({ acceptedAt: new Date(), updatedAt: new Date() })
        .where(eq(userInvitation.id, invitation.id));
    });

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
        redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/reset-password`,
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
