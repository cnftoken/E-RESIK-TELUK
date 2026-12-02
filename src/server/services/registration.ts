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
  requestedAt: Date;
}

const INVALID_REGISTRATION =
  'Nomor pelanggan tidak dapat diverifikasi. Periksa kembali nomor pelanggan, lalu coba lagi.';
const PENDING_REGISTRATION_EXISTS =
  'Permohonan untuk data pelanggan ini sedang menunggu persetujuan administrator.';

function hasConstraint(error: unknown, constraint: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'constraint' in error &&
    error.constraint === constraint
  );
}

function customerKeyHash(nomorPelanggan: string): string {
  return createHmac('sha256', env.BETTER_AUTH_SECRET)
    .update(nomorPelanggan.trim().toUpperCase())
    .digest('hex');
}

async function consumeRegistrationAttempt(nomorPelanggan: string): Promise<boolean> {
  const now = new Date();
  const resetBefore = new Date(now.getTime() - RATE_LIMIT.register.windowMs);
  const keyHash = customerKeyHash(nomorPelanggan);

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

  if (!(await consumeRegistrationAttempt(input.nomorPelanggan || input.email))) {
    return { error: 'Terlalu banyak percobaan. Silakan coba kembali dalam 15 menit.' };
  }

  const [customer] = input.nomorPelanggan
    ? await db
        .select({ id: pelanggan.id, userId: pelanggan.userId, status: pelanggan.status })
        .from(pelanggan)
        .where(eq(pelanggan.nomorPelanggan, input.nomorPelanggan))
        .limit(1)
    : [undefined];

  // Nomor pelanggan is optional and informational. Only link an existing,
  // eligible customer record; an unmatched number must not block registration.
  const linkedCustomer = customer && !customer.userId && customer.status === PelangganStatus.AKTIF
    ? customer
    : undefined;

  if (linkedCustomer) {
    const [pendingRequest] = await db
      .select({ id: userRegistrationRequest.id })
      .from(userRegistrationRequest)
      .where(and(
        eq(userRegistrationRequest.pelangganId, linkedCustomer.id),
        eq(userRegistrationRequest.status, PendaftaranWargaStatus.PENDING)
      ))
      .limit(1);
    if (pendingRequest) return { error: PENDING_REGISTRATION_EXISTS };

    const [pendingInvitation] = await db
      .select({ id: userInvitation.id })
      .from(userInvitation)
      .where(and(
        eq(userInvitation.pelangganId, linkedCustomer.id),
        isNull(userInvitation.acceptedAt),
        gt(userInvitation.expiresAt, new Date())
      ))
      .limit(1);
    if (pendingInvitation) return { error: INVALID_REGISTRATION };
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
      let currentCustomer: { id: string; userId: string | null; status: PelangganStatus } | undefined;
      if (linkedCustomer) {
        const [lockedCustomer] = await tx
          .select({ id: pelanggan.id, userId: pelanggan.userId, status: pelanggan.status })
          .from(pelanggan)
          .where(eq(pelanggan.id, linkedCustomer.id))
          .for('update')
          .limit(1);
        currentCustomer = lockedCustomer;
        const [pendingInvitation] = await tx
          .select({ id: userInvitation.id })
          .from(userInvitation)
          .where(and(
            eq(userInvitation.pelangganId, linkedCustomer.id),
            isNull(userInvitation.acceptedAt),
            gt(userInvitation.expiresAt, new Date())
          ))
          .limit(1);
        if (!currentCustomer || currentCustomer.userId || currentCustomer.status !== PelangganStatus.AKTIF || pendingInvitation) {
          throw new Error(INVALID_REGISTRATION);
        }
        await tx.update(pelanggan)
          .set({ kategoriId: input.kategoriId, updatedAt: new Date() })
          .where(eq(pelanggan.id, currentCustomer.id));
      }

      await tx.insert(userRegistrationRequest).values({
        userId: created.user.id,
        pelangganId: currentCustomer?.id ?? null,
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

    if (error instanceof Error && error.message === INVALID_REGISTRATION) {
      return { error: INVALID_REGISTRATION };
    }
    if (hasConstraint(error, 'user_registration_request_pending_customer_idx')) {
      return { error: PENDING_REGISTRATION_EXISTS };
    }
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
      nomorPelanggan: pelanggan.nomorPelanggan,
      namaPelanggan: pelanggan.nama,
      statusPelanggan: pelanggan.status,
      requestedAt: userRegistrationRequest.requestedAt,
    })
    .from(userRegistrationRequest)
    .innerJoin(users, eq(userRegistrationRequest.userId, users.id))
    .innerJoin(pelanggan, eq(userRegistrationRequest.pelangganId, pelanggan.id))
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
