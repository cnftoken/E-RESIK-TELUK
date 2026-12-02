import { createHmac } from 'node:crypto';

import { and, asc, eq, gt, isNull, lt, sql } from 'drizzle-orm';

import { db } from '@/db';
import {
  kategori,
  pelanggan,
  registrationAttempt,
  sessions,
  userInvitation,
  userRegistrationRequest,
  users,
} from '@/db/schema';
import { env } from '@/env';
import { auth } from '@/lib/auth';
import { RATE_LIMIT } from '@/lib/config';
import { PendaftaranWargaStatus, PelangganStatus, Permission, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { withAudit } from '@/server/services/audit';

export interface ResidentRegistrationInput {
  name: string;
  email: string;
  password: string;
  nomorPelanggan?: string;
  kategoriId: string;
}

export interface PendingResidentRegistration {
  id: string;
  userId: string;
  name: string;
  email: string;
  pelangganId: string | null;
  nomorPelanggan: string | null;
  namaPelanggan: string | null;
  statusPelanggan: string | null;
  kategoriNama: string | null;
  requestedAt: Date;
}

function customerKeyHash(nomorPelanggan: string): string {
  return createHmac('sha256', env.BETTER_AUTH_SECRET)
    .update(nomorPelanggan.trim().toUpperCase())
    .digest('hex');
}

async function consumeRegistrationAttempt(registrationKey: string): Promise<boolean> {
  const now = new Date();
  const resetBefore = new Date(now.getTime() - RATE_LIMIT.register.windowMs);
  const keyHash = customerKeyHash(registrationKey);

  await db
    .delete(registrationAttempt)
    .where(lt(registrationAttempt.windowStartedAt, new Date(now.getTime() - 24 * 60 * 60 * 1000)));

  const [attempt] = await db
    .insert(registrationAttempt)
    .values({ customerKeyHash: keyHash, attempts: 1, windowStartedAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: registrationAttempt.customerKeyHash,
      set: {
        attempts: sql`CASE WHEN ${registrationAttempt.windowStartedAt} <= ${resetBefore} THEN 1 ELSE ${registrationAttempt.attempts} + 1 END`,
        windowStartedAt: sql`CASE WHEN ${registrationAttempt.windowStartedAt} <= ${resetBefore} THEN ${now} ELSE ${registrationAttempt.windowStartedAt} END`,
        updatedAt: now,
      },
    })
    .returning({ attempts: registrationAttempt.attempts });

  return (attempt?.attempts ?? RATE_LIMIT.register.max + 1) <= RATE_LIMIT.register.max;
}

export async function submitResidentRegistration(
  input: ResidentRegistrationInput,
  requestHeaders: Headers
): Promise<{ success: string } | { error: string }> {
  const [selectedCategory] = await db
    .select({ id: kategori.id })
    .from(kategori)
    .where(and(eq(kategori.id, input.kategoriId), eq(kategori.isActive, true)))
    .limit(1);
  if (!selectedCategory) return { error: 'Kategori tidak tersedia. Pilih kategori aktif.' };

  if (!(await consumeRegistrationAttempt(input.email))) {
    return { error: 'Terlalu banyak percobaan. Silakan coba kembali dalam 15 menit.' };
  }

  // Matching is best-effort only: an unknown, inactive, or already-linked
  // customer number never prevents the resident from submitting an account request.
  const [candidateCustomer] = input.nomorPelanggan
    ? await db
        .select({ id: pelanggan.id, userId: pelanggan.userId, status: pelanggan.status })
        .from(pelanggan)
        .where(eq(pelanggan.nomorPelanggan, input.nomorPelanggan.trim().toUpperCase()))
        .limit(1)
    : [undefined];
  let linkedCustomerId: string | null = null;
  if (
    candidateCustomer &&
    !candidateCustomer.userId &&
    candidateCustomer.status === PelangganStatus.AKTIF
  ) {
    const [pendingRequest] = await db
      .select({ id: userRegistrationRequest.id })
      .from(userRegistrationRequest)
      .where(
        and(
          eq(userRegistrationRequest.pelangganId, candidateCustomer.id),
          eq(userRegistrationRequest.status, PendaftaranWargaStatus.PENDING)
        )
      )
      .limit(1);
    const [pendingInvitation] = await db
      .select({ id: userInvitation.id })
      .from(userInvitation)
      .where(
        and(
          eq(userInvitation.pelangganId, candidateCustomer.id),
          isNull(userInvitation.acceptedAt),
          gt(userInvitation.expiresAt, new Date())
        )
      )
      .limit(1);
    if (!pendingRequest && !pendingInvitation) linkedCustomerId = candidateCustomer.id;
  }

  const [existingUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.email}) = ${input.email}`)
    .limit(1);
  if (existingUser) {
    return { error: 'Email tidak dapat digunakan. Silakan masuk atau gunakan email lain.' };
  }

  const created = await auth.api.signUpEmail({
    body: {
      name: input.name,
      email: input.email,
      password: input.password,
    },
    headers: requestHeaders,
  });

  try {
    await db.transaction(async (tx) => {
      let finalCustomerId: string | null = null;
      if (linkedCustomerId) {
        const [currentCustomer] = await tx
          .select({ id: pelanggan.id, userId: pelanggan.userId, status: pelanggan.status })
          .from(pelanggan)
          .where(eq(pelanggan.id, linkedCustomerId))
          .for('update')
          .limit(1);
        const [pendingRequest] = await tx
          .select({ id: userRegistrationRequest.id })
          .from(userRegistrationRequest)
          .where(
            and(
              eq(userRegistrationRequest.pelangganId, linkedCustomerId),
              eq(userRegistrationRequest.status, PendaftaranWargaStatus.PENDING)
            )
          )
          .limit(1);
        const [pendingInvitation] = await tx
          .select({ id: userInvitation.id })
          .from(userInvitation)
          .where(
            and(
              eq(userInvitation.pelangganId, linkedCustomerId),
              isNull(userInvitation.acceptedAt),
              gt(userInvitation.expiresAt, new Date())
            )
          )
          .limit(1);
        if (
          currentCustomer &&
          !currentCustomer.userId &&
          currentCustomer.status === PelangganStatus.AKTIF &&
          !pendingRequest &&
          !pendingInvitation
        ) {
          finalCustomerId = currentCustomer.id;
          await tx
            .update(pelanggan)
            .set({ kategoriId: input.kategoriId, updatedAt: new Date() })
            .where(eq(pelanggan.id, currentCustomer.id));
        }
      }

      await tx.insert(userRegistrationRequest).values({
        userId: created.user.id,
        pelangganId: finalCustomerId,
        nomorPelanggan: input.nomorPelanggan?.trim() || null,
        kategoriId: input.kategoriId,
        status: PendaftaranWargaStatus.PENDING,
      });

      await tx.delete(sessions).where(eq(sessions.userId, created.user.id));
      await tx
        .update(users)
        .set({
          role: UserRole.WARGA,
          isActive: false,
          updatedAt: new Date(),
        })
        .where(eq(users.id, created.user.id));
    });
  } catch (error) {
    await db.transaction(async (tx) => {
      await tx
        .delete(userRegistrationRequest)
        .where(
          and(
            eq(userRegistrationRequest.userId, created.user.id),
            eq(userRegistrationRequest.status, PendaftaranWargaStatus.PENDING)
          )
        );
      await tx.delete(users).where(and(eq(users.id, created.user.id), eq(users.isActive, false)));
    });

    throw error;
  }

  return {
    success: 'Permohonan diterima. Akun hanya dapat digunakan setelah disetujui administrator.',
  };
}

export async function listPendingResidentRegistrations(): Promise<PendingResidentRegistration[]> {
  return db
    .select({
      id: userRegistrationRequest.id,
      userId: users.id,
      name: users.name,
      email: users.email,
      pelangganId: pelanggan.id,
      nomorPelanggan: sql<
        string | null
      >`coalesce(${userRegistrationRequest.nomorPelanggan}, ${pelanggan.nomorPelanggan})`,
      namaPelanggan: pelanggan.nama,
      statusPelanggan: pelanggan.status,
      kategoriNama: kategori.nama,
      requestedAt: userRegistrationRequest.requestedAt,
    })
    .from(userRegistrationRequest)
    .innerJoin(users, eq(userRegistrationRequest.userId, users.id))
    .leftJoin(pelanggan, eq(userRegistrationRequest.pelangganId, pelanggan.id))
    .leftJoin(kategori, eq(userRegistrationRequest.kategoriId, kategori.id))
    .where(eq(userRegistrationRequest.status, PendaftaranWargaStatus.PENDING))
    .orderBy(asc(userRegistrationRequest.requestedAt));
}

export async function reviewResidentRegistration(
  requestId: string,
  decision: PendaftaranWargaStatus.APPROVED | PendaftaranWargaStatus.REJECTED,
  actorId: string,
  actorRole: string
): Promise<void> {
  if (!userHasPermission({ role: actorRole }, Permission.PENGGUNA_KELOLA)) {
    throw new Error('Tidak berhak mengelola pendaftaran warga');
  }

  await db.transaction(async (tx) => {
    const [request] = await tx
      .select({
        id: userRegistrationRequest.id,
        userId: userRegistrationRequest.userId,
        pelangganId: userRegistrationRequest.pelangganId,
        status: userRegistrationRequest.status,
      })
      .from(userRegistrationRequest)
      .where(eq(userRegistrationRequest.id, requestId))
      .for('update')
      .limit(1);

    if (!request || request.status !== PendaftaranWargaStatus.PENDING || !request.userId) {
      throw new Error('Permohonan sudah diproses atau tidak ditemukan');
    }

    const now = new Date();
    if (decision === PendaftaranWargaStatus.APPROVED) {
      const [user] = await tx
        .select({ isActive: users.isActive, role: users.role })
        .from(users)
        .where(eq(users.id, request.userId))
        .for('update')
        .limit(1);

      if (!user || user.isActive || user.role !== UserRole.WARGA) {
        throw new Error('Data permohonan tidak lagi memenuhi syarat untuk disetujui');
      }

      if (request.pelangganId) {
        const [customer] = await tx
          .select({ userId: pelanggan.userId, status: pelanggan.status })
          .from(pelanggan)
          .where(eq(pelanggan.id, request.pelangganId))
          .for('update')
          .limit(1);
        if (!customer || customer.userId || customer.status !== PelangganStatus.AKTIF) {
          throw new Error('Data pelanggan tidak lagi memenuhi syarat untuk ditautkan');
        }
        await tx
          .update(pelanggan)
          .set({ userId: request.userId, verifiedAt: now, verifiedBy: actorId, updatedAt: now })
          .where(eq(pelanggan.id, request.pelangganId));
      }

      await tx
        .update(users)
        .set({ isActive: true, updatedAt: now })
        .where(eq(users.id, request.userId));
      await tx
        .update(userRegistrationRequest)
        .set({
          status: PendaftaranWargaStatus.APPROVED,
          reviewedBy: actorId,
          reviewedAt: now,
        })
        .where(eq(userRegistrationRequest.id, request.id));
    } else {
      const [user] = await tx
        .select({ isActive: users.isActive })
        .from(users)
        .where(eq(users.id, request.userId))
        .for('update')
        .limit(1);
      if (!user || user.isActive) {
        throw new Error('Akun permohonan tidak dapat ditolak');
      }

      await tx
        .update(userRegistrationRequest)
        .set({
          userId: null,
          status: PendaftaranWargaStatus.REJECTED,
          reviewedBy: actorId,
          reviewedAt: now,
        })
        .where(eq(userRegistrationRequest.id, request.id));
      await tx.delete(sessions).where(eq(sessions.userId, request.userId));
      await tx.delete(users).where(eq(users.id, request.userId));
    }

    await withAudit(tx, {
      userId: actorId,
      aksi:
        decision === PendaftaranWargaStatus.APPROVED
          ? 'PENDAFTARAN_WARGA_DISETUJUI'
          : 'PENDAFTARAN_WARGA_DITOLAK',
      entitas: 'user_registration_request',
      entitasId: request.id,
      dataLama: { status: PendaftaranWargaStatus.PENDING },
      dataBaru: { status: decision, pelangganId: request.pelangganId },
    });
  });
}
