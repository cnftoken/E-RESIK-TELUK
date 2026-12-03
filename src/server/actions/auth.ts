'use server';

import { createHash } from 'crypto';

import { addMinutes } from 'date-fns';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { sessions, userInvitation, users, wilayah } from '@/db/schema';
import { auth } from '@/lib/auth';
import { getServerSession } from '@/lib/auth-server';
import { generateInvitationToken } from '@/lib/crypto';
import { canInviteRole, Permission, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';

const inviteSchema = z.object({
  email: z.string().email('Email tidak valid'),
  role: z.nativeEnum(UserRole).refine((role) => role !== UserRole.WARGA, {
    message: 'Akun pelanggan harus dibuat melalui pendaftaran mandiri.',
  }),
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
  if (!canInviteRole(session.user.role, parsed.data.role)) {
    return { error: 'Peran tersebut hanya dapat ditetapkan oleh Ketua.' };
  }
  const requiresWilayah = [UserRole.SEKSI_IURAN, UserRole.SEKSI_OPERASIONAL].includes(
    parsed.data.role
  );
  if (requiresWilayah && !parsed.data.wilayahId) {
    return { error: 'Wilayah wajib ditetapkan untuk Seksi Iuran dan Seksi Operasional.' };
  }
  if (!requiresWilayah && parsed.data.wilayahId) {
    return { error: 'Penempatan wilayah hanya berlaku untuk Seksi Iuran dan Seksi Operasional.' };
  }

  try {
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

    const wilayahId = parsed.data.wilayahId ?? null;
    if (wilayahId) {
      const [assignedWilayah] = await db
        .select({ id: wilayah.id, isActive: wilayah.isActive })
        .from(wilayah)
        .where(eq(wilayah.id, wilayahId))
        .limit(1);
      if (!assignedWilayah || !assignedWilayah.isActive) {
        return { error: 'Wilayah aktif yang dipilih tidak ditemukan.' };
      }
    }

    // Generate cryptographic invitation token
    const { token, tokenHash } = generateInvitationToken();
    const expiresAt = addMinutes(now, INVITATION_EXPIRY_MINUTES);

    // Store invitation in database
    await db.insert(userInvitation).values({
      email: parsed.data.email,
      role: parsed.data.role,
      wilayahId,
      tokenHash,
      invitedBy: session.user.id,
      expiresAt,
    });

    const invitationUrl = `${process.env.NEXT_PUBLIC_APP_URL}/invite/accept?token=${encodeURIComponent(
      token
    )}`;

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
  let accountCreated = false;
  let invitationEmail: string | null = null;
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
    invitationEmail = invitation.email;

    if (invitation.acceptedAt) {
      return { error: 'Undangan sudah diterima' };
    }

    if (new Date(invitation.expiresAt) < new Date()) {
      return { error: 'Undangan sudah kedaluwarsa' };
    }

    if (invitation.role === UserRole.WARGA || invitation.pelangganId) {
      return { error: 'Akun pelanggan harus dibuat melalui pendaftaran mandiri.' };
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
    accountCreated = true;

    // Get the created user to update role and wilayah
    const userResult = await db.query.users.findFirst({
      where: (table, { eq }) => eq(table.email, invitation.email),
    });
    if (!userResult) {
      throw new Error('Gagal membuat akun pengguna');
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

      const [currentInviter] = await tx
        .select({ role: users.role, isActive: users.isActive })
        .from(users)
        .where(eq(users.id, currentInvitation.invitedBy))
        .for('update')
        .limit(1);

      if (
        !currentInviter ||
        !currentInviter.isActive ||
        !canInviteRole(currentInviter.role, currentInvitation.role as UserRole)
      ) {
        throw new Error('Undangan tidak lagi memiliki otorisasi peran yang valid');
      }

      const requiresWilayah = [
        UserRole.SEKSI_IURAN,
        UserRole.SEKSI_OPERASIONAL,
      ].includes(currentInvitation.role as UserRole);
      if (requiresWilayah && !currentInvitation.wilayahId) {
        throw new Error('Undangan petugas belum memiliki wilayah tugas.');
      }
      if (currentInvitation.wilayahId) {
        const [assignedWilayah] = await tx
          .select({ isActive: wilayah.isActive })
          .from(wilayah)
          .where(eq(wilayah.id, currentInvitation.wilayahId))
          .limit(1);
        if (!assignedWilayah?.isActive) {
          throw new Error('Wilayah tugas pada undangan sudah tidak aktif. Minta undangan baru.');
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
    const emailForCleanup = invitationEmail;
    if (accountCreated && emailForCleanup) {
      try {
        const createdUser = await db.query.users.findFirst({
          where: (table, { eq }) => eq(table.email, emailForCleanup),
          columns: { id: true },
        });
        if (createdUser) {
          await db.delete(users).where(eq(users.id, createdUser.id));
        }
      } catch {
        // Preserve the original invitation error if compensating cleanup also fails.
      }
    }
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal menerima undangan' };
  }
}
