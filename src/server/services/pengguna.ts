import { and, eq } from 'drizzle-orm';

import { db } from '@/db';
import { pelanggan, sessions, userRegistrationRequest, users } from '@/db/schema';
import {
  canManageUserRole,
  PendaftaranWargaStatus,
  PelangganStatus,
  Permission,
  UserRole,
  hasPermission,
} from '@/lib/domain';
import { withAudit } from '@/server/services/audit';

export async function setPenggunaActive(
  targetUserId: string,
  isActive: boolean,
  actorId: string,
  actorRole: string
): Promise<void> {
  if (!hasPermission(actorRole as UserRole, Permission.PENGGUNA_KELOLA)) {
    throw new Error('Tidak berhak mengelola pengguna');
  }
  if (targetUserId === actorId) {
    throw new Error('Akun sendiri tidak dapat dinonaktifkan');
  }

  await db.transaction(async (tx) => {
    const [current] = await tx
      .select({
        id: users.id,
        role: users.role,
        isActive: users.isActive,
      })
      .from(users)
      .where(eq(users.id, targetUserId))
      .for('update')
      .limit(1);

    if (!current) {
      throw new Error('Pengguna tidak ditemukan');
    }
    if (!canManageUserRole(actorRole, current.role as UserRole)) {
      throw new Error(
        'Sekretaris hanya dapat mengelola akun warga dan seksi iuran, operasional, atau penyuluhan.'
      );
    }
    if (current.isActive === isActive) return;
    if (isActive) {
      const [pendingRegistration] = await tx
        .select({ id: userRegistrationRequest.id })
        .from(userRegistrationRequest)
        .where(
          and(
            eq(userRegistrationRequest.userId, targetUserId),
            eq(userRegistrationRequest.status, PendaftaranWargaStatus.PENDING)
          )
        )
        .limit(1);
      if (pendingRegistration) {
        throw new Error('Gunakan persetujuan pendaftaran warga untuk mengaktifkan akun ini');
      }
    }

    await tx
      .update(users)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(users.id, targetUserId));

    if (!isActive) {
      await tx.delete(sessions).where(eq(sessions.userId, targetUserId));
    }

    await withAudit(tx, {
      userId: actorId,
      aksi: isActive ? 'PENGGUNA_AKTIFKAN' : 'PENGGUNA_NONAKTIFKAN',
      entitas: 'users',
      entitasId: targetUserId,
      dataLama: { ...current },
      dataBaru: { ...current, isActive },
    });
  });
}

export async function linkResidentToCustomer(
  targetUserId: string,
  customerId: string,
  actorId: string,
  actorRole: string
): Promise<void> {
  if (!hasPermission(actorRole as UserRole, Permission.PENGGUNA_KELOLA)) {
    throw new Error('Tidak berhak mengelola pengguna');
  }

  await db.transaction(async (tx) => {
    const [user] = await tx
      .select({ id: users.id, role: users.role, isActive: users.isActive })
      .from(users)
      .where(eq(users.id, targetUserId))
      .for('update')
      .limit(1);

    if (!user || user.role !== UserRole.WARGA || !user.isActive) {
      throw new Error('Hanya akun warga aktif yang dapat ditautkan');
    }

    const [existingLink] = await tx
      .select({ id: pelanggan.id })
      .from(pelanggan)
      .where(eq(pelanggan.userId, targetUserId))
      .for('update')
      .limit(1);
    if (existingLink) throw new Error('Akun warga sudah tertaut ke pelanggan');

    const [customer] = await tx
      .select({
        id: pelanggan.id,
        nama: pelanggan.nama,
        nomorPelanggan: pelanggan.nomorPelanggan,
        userId: pelanggan.userId,
        status: pelanggan.status,
      })
      .from(pelanggan)
      .where(eq(pelanggan.id, customerId))
      .for('update')
      .limit(1);

    if (!customer || customer.userId || customer.status !== PelangganStatus.AKTIF) {
      throw new Error('Pelanggan tidak tersedia untuk ditautkan');
    }

    const now = new Date();
    await tx
      .update(pelanggan)
      .set({
        userId: targetUserId,
        verifiedAt: now,
        verifiedBy: actorId,
        updatedAt: now,
      })
      .where(eq(pelanggan.id, customerId));

    await withAudit(tx, {
      userId: actorId,
      aksi: 'WARGA_TAUTKAN_PELANGGAN',
      entitas: 'pelanggan',
      entitasId: customerId,
      dataLama: { userId: null },
      dataBaru: {
        userId: targetUserId,
        nomorPelanggan: customer.nomorPelanggan,
        namaPelanggan: customer.nama,
      },
    });
  });
}
