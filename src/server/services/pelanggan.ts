import { and, count, desc, eq, ilike, isNull, ne, or, sql } from 'drizzle-orm';

import { db } from '@/db';
import { kategori, pelanggan, sessions, users, wilayah } from '@/db/schema';
import {
  decryptNIK,
  encryptNIK,
  hashNIK,
  hashPhoneNumber,
  normalizePhoneNumber,
} from '@/lib/crypto';
import {
  PelangganStatus,
  StatusLayananPelanggan,
  UserRole,
  Permission,
  hasPermission,
} from '@/lib/domain';
import { withAudit } from '@/server/services/audit';
import { generateNomorPelanggan } from '@/server/services/nomor-pelanggan';

export interface PelangganInput {
  nama: string;
  nik: string;
  alamat: string;
  rt: string;
  rw: string;
  wilayahId: string;
  kategoriId: string;
  noTelp: string | null;
  email: string | null;
  status: PelangganStatus;
  userId?: string;
}

export interface PelangganRow {
  id: string;
  nomorPelanggan: string;
  nama: string;
  nikEncrypted: string;
  nikIv: string;
  nikAuthTag: string;
  nikKeyVersion: number;
  alamat: string;
  rt: string;
  rw: string;
  wilayahId: string;
  kategoriId: string;
  status: PelangganStatus;
  statusLayanan: StatusLayananPelanggan;
  tanggalMulaiLayanan: Date | null;
  tanggalMulaiPenagihan: Date | null;
  layananDiaktifkanPada: Date | null;
  noTelp: string | null;
  email: string | null;
  createdAt: Date;
  updatedAt: Date;
  wilayahNama: string | null;
  wilayahKode: string | null;
  kategoriNama: string | null;
  userId?: string | null;
}

export interface PelangganListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: PelangganStatus;
  wilayahId?: string;
  kategoriId?: string;
}

async function assertUniqueCustomerEmail(
  email: string | null,
  excludeCustomerId?: string,
  excludeUserId?: string
): Promise<void> {
  if (!email?.trim()) return;
  const normalizedEmail = email.trim().toLowerCase();
  const customerConditions = [sql`lower(btrim(${pelanggan.email})) = ${normalizedEmail}`];
  if (excludeCustomerId) customerConditions.push(ne(pelanggan.id, excludeCustomerId));
  const [duplicateCustomer] = await db
    .select({ id: pelanggan.id })
    .from(pelanggan)
    .where(and(...customerConditions))
    .limit(1);
  if (duplicateCustomer) throw new Error('Email sudah tercatat pada data pelanggan lain.');
  const userConditions = [sql`lower(btrim(${users.email})) = ${normalizedEmail}`];
  if (excludeUserId) userConditions.push(ne(users.id, excludeUserId));
  const [duplicateUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(...userConditions))
    .limit(1);
  if (duplicateUser) throw new Error('Email sudah digunakan oleh akun lain.');
}

async function assertUniqueCustomerIdentity(
  nik: string,
  phone: string | null,
  excludeCustomerId?: string
): Promise<void> {
  const conditions = [];
  if (excludeCustomerId) conditions.push(ne(pelanggan.id, excludeCustomerId));

  const [duplicateNIK] = await db
    .select({ id: pelanggan.id })
    .from(pelanggan)
    .where(and(eq(pelanggan.nikHash, hashNIK(nik)), ...conditions))
    .limit(1);
  if (duplicateNIK) throw new Error('NIK sudah digunakan oleh pelanggan lain.');

  const legacyNIK = await db
    .select({
      id: pelanggan.id,
      ciphertext: pelanggan.nikEncrypted,
      iv: pelanggan.nikIv,
      authTag: pelanggan.nikAuthTag,
      keyVersion: pelanggan.nikKeyVersion,
    })
    .from(pelanggan)
    .where(isNull(pelanggan.nikHash));
  for (const row of legacyNIK) {
    if (row.id === excludeCustomerId) continue;
    try {
      if (
        decryptNIK({
          ciphertext: row.ciphertext,
          iv: row.iv,
          authTag: row.authTag,
          keyVersion: row.keyVersion,
        }) === nik
      )
        throw new Error('NIK sudah digunakan oleh pelanggan lain.');
    } catch (error) {
      if (error instanceof Error && error.message === 'NIK sudah digunakan oleh pelanggan lain.')
        throw error;
      throw new Error('NIK pelanggan lama tidak dapat diverifikasi. Hubungi administrator.');
    }
  }

  if (!phone) return;
  const phoneHash = hashPhoneNumber(phone);
  const [duplicatePhone] = await db
    .select({ id: pelanggan.id })
    .from(pelanggan)
    .where(and(eq(pelanggan.noTelpHash, phoneHash), ...conditions))
    .limit(1);
  if (duplicatePhone) throw new Error('Nomor telepon sudah digunakan oleh pelanggan lain.');

  const legacyPhones = await db
    .select({ id: pelanggan.id, noTelp: pelanggan.noTelp })
    .from(pelanggan)
    .where(isNull(pelanggan.noTelpHash));
  for (const row of legacyPhones) {
    if (row.id === excludeCustomerId || !row.noTelp) continue;
    try {
      if (normalizePhoneNumber(row.noTelp) === phone) {
        throw new Error('Nomor telepon sudah digunakan oleh pelanggan lain.');
      }
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === 'Nomor telepon sudah digunakan oleh pelanggan lain.'
      )
        throw error;
      if (row.noTelp.replace(/\\D/g, '') === phone) {
        throw new Error('Nomor telepon sudah digunakan oleh pelanggan lain.');
      }
    }
  }
}

export function canManagePelanggan(role: string): boolean {
  return hasPermission(role as UserRole, Permission.PELANGGAN_UBAH);
}

export async function listPelanggan(params: PelangganListParams = {}): Promise<{
  rows: PelangganRow[];
  total: number;
}> {
  const { page = 1, pageSize = 25, search, status, wilayahId, kategoriId } = params;
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (search) {
    conditions.push(
      or(
        ilike(pelanggan.nama, `%${search}%`),
        ilike(pelanggan.nomorPelanggan, `%${search}%`),
        ilike(pelanggan.alamat, `%${search}%`),
        ilike(pelanggan.noTelp, `%${search}%`),
        ilike(pelanggan.email, `%${search}%`)
      )
    );
  }
  if (status) {
    conditions.push(eq(pelanggan.status, status));
  }
  if (wilayahId) {
    conditions.push(eq(pelanggan.wilayahId, wilayahId));
  }
  if (kategoriId) {
    conditions.push(eq(pelanggan.kategoriId, kategoriId));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, totalResult] = await Promise.all([
    db
      .select({
        id: pelanggan.id,
        nomorPelanggan: pelanggan.nomorPelanggan,
        nama: pelanggan.nama,
        nikEncrypted: pelanggan.nikEncrypted,
        nikIv: pelanggan.nikIv,
        nikAuthTag: pelanggan.nikAuthTag,
        nikKeyVersion: pelanggan.nikKeyVersion,
        alamat: pelanggan.alamat,
        rt: pelanggan.rt,
        rw: pelanggan.rw,
        wilayahId: pelanggan.wilayahId,
        kategoriId: pelanggan.kategoriId,
        status: pelanggan.status,
        noTelp: pelanggan.noTelp,
        email: pelanggan.email,
        createdAt: pelanggan.createdAt,
        updatedAt: pelanggan.updatedAt,
        wilayahNama: wilayah.nama,
        wilayahKode: wilayah.kode,
        kategoriNama: kategori.nama,
      })
      .from(pelanggan)
      .leftJoin(wilayah, eq(pelanggan.wilayahId, wilayah.id))
      .leftJoin(kategori, eq(pelanggan.kategoriId, kategori.id))
      .where(whereClause)
      .orderBy(desc(pelanggan.createdAt))
      .limit(pageSize)
      .offset(offset),
    db.select({ count: count() }).from(pelanggan).where(whereClause),
  ]);

  return {
    rows: rows as unknown as PelangganRow[],
    total: totalResult[0]?.count ?? 0,
  };
}

export async function getPelangganById(id: string): Promise<PelangganRow | null> {
  const [row] = await db
    .select({
      id: pelanggan.id,
      nomorPelanggan: pelanggan.nomorPelanggan,
      nama: pelanggan.nama,
      nikEncrypted: pelanggan.nikEncrypted,
      nikIv: pelanggan.nikIv,
      nikAuthTag: pelanggan.nikAuthTag,
      nikKeyVersion: pelanggan.nikKeyVersion,
      alamat: pelanggan.alamat,
      rt: pelanggan.rt,
      rw: pelanggan.rw,
      wilayahId: pelanggan.wilayahId,
      kategoriId: pelanggan.kategoriId,
      status: pelanggan.status,
      statusLayanan: pelanggan.statusLayanan,
      tanggalMulaiLayanan: pelanggan.tanggalMulaiLayanan,
      tanggalMulaiPenagihan: pelanggan.tanggalMulaiPenagihan,
      layananDiaktifkanPada: pelanggan.layananDiaktifkanPada,
      noTelp: pelanggan.noTelp,
      email: pelanggan.email,
      userId: pelanggan.userId,
      createdAt: pelanggan.createdAt,
      updatedAt: pelanggan.updatedAt,
      wilayahNama: wilayah.nama,
      wilayahKode: wilayah.kode,
      kategoriNama: kategori.nama,
    })
    .from(pelanggan)
    .leftJoin(wilayah, eq(pelanggan.wilayahId, wilayah.id))
    .leftJoin(kategori, eq(pelanggan.kategoriId, kategori.id))
    .where(eq(pelanggan.id, id))
    .limit(1);

  if (!row) return null;
  return row as unknown as PelangganRow;
}

export async function getPelangganByNomor(nomorPelanggan: string): Promise<PelangganRow | null> {
  const [row] = await db
    .select({
      id: pelanggan.id,
      nomorPelanggan: pelanggan.nomorPelanggan,
      nama: pelanggan.nama,
      nikEncrypted: pelanggan.nikEncrypted,
      nikIv: pelanggan.nikIv,
      nikAuthTag: pelanggan.nikAuthTag,
      nikKeyVersion: pelanggan.nikKeyVersion,
      alamat: pelanggan.alamat,
      rt: pelanggan.rt,
      rw: pelanggan.rw,
      wilayahId: pelanggan.wilayahId,
      kategoriId: pelanggan.kategoriId,
      status: pelanggan.status,
      statusLayanan: pelanggan.statusLayanan,
      tanggalMulaiLayanan: pelanggan.tanggalMulaiLayanan,
      tanggalMulaiPenagihan: pelanggan.tanggalMulaiPenagihan,
      layananDiaktifkanPada: pelanggan.layananDiaktifkanPada,
      noTelp: pelanggan.noTelp,
      email: pelanggan.email,
      createdAt: pelanggan.createdAt,
      updatedAt: pelanggan.updatedAt,
    })
    .from(pelanggan)
    .where(eq(pelanggan.nomorPelanggan, nomorPelanggan))
    .limit(1);

  if (!row) return null;
  return row as unknown as PelangganRow;
}

export async function createPelanggan(
  input: PelangganInput,
  actorId: string
): Promise<PelangganRow> {
  const encrypted = encryptNIK(input.nik);
  const normalizedPhone = input.noTelp ? normalizePhoneNumber(input.noTelp) : null;
  await assertUniqueCustomerIdentity(input.nik, normalizedPhone);
  await assertUniqueCustomerEmail(input.email, undefined, input.userId);

  const row = await db.transaction(async (tx) => {
    const nomorPelanggan = await generateNomorPelanggan(tx);
    const [inserted] = await tx
      .insert(pelanggan)
      .values({
        nomorPelanggan,
        nama: input.nama,
        nikEncrypted: encrypted.ciphertext,
        nikIv: encrypted.iv,
        nikAuthTag: encrypted.authTag,
        nikKeyVersion: encrypted.keyVersion,
        nikHash: hashNIK(input.nik),
        alamat: input.alamat,
        rt: input.rt,
        rw: input.rw,
        wilayahId: input.wilayahId,
        kategoriId: input.kategoriId,
        status: input.status,
        noTelp: normalizedPhone,
        noTelpHash: normalizedPhone ? hashPhoneNumber(normalizedPhone) : null,
        email: input.email,
        userId: input.userId ?? null,
      })
      .returning();

    if (input.userId) {
      await tx
        .update(users)
        .set({
          role: UserRole.WARGA,
          phone: normalizedPhone,
          address: input.alamat,
          rt: input.rt,
          rw: input.rw,
          wilayahId: input.wilayahId,
          isActive: input.status === PelangganStatus.AKTIF,
          updatedAt: new Date(),
        })
        .where(eq(users.id, input.userId));
      await tx.delete(sessions).where(eq(sessions.userId, input.userId));
    }

    await withAudit(tx, {
      userId: actorId,
      aksi: 'PELANGGAN_CREATE',
      entitas: 'pelanggan',
      entitasId: inserted.id,
      dataBaru: {
        nomorPelanggan,
        nama: input.nama,
        nikLast4: encrypted.ciphertext.slice(-4),
        wilayahId: input.wilayahId,
        kategoriId: input.kategoriId,
        status: input.status,
        akunUserId: input.userId ?? null,
      },
    });

    return inserted;
  });

  return row as unknown as PelangganRow;
}

export async function updatePelanggan(
  id: string,
  input: Partial<Omit<PelangganInput, 'nomorPelanggan'>>,
  actorId: string
): Promise<PelangganRow> {
  const current = await getPelangganById(id);
  if (!current) {
    throw new Error('Pelanggan tidak ditemukan');
  }
  if (input.nik !== undefined || input.noTelp !== undefined) {
    await assertUniqueCustomerIdentity(
      input.nik ??
        decryptNIK({
          ciphertext: current.nikEncrypted,
          iv: current.nikIv,
          authTag: current.nikAuthTag,
          keyVersion: current.nikKeyVersion,
        }),
      input.noTelp === undefined
        ? current.noTelp
        : input.noTelp
          ? normalizePhoneNumber(input.noTelp)
          : null,
      id
    );
  }

  if (input.email !== undefined) {
    if (current.userId && !input.email) {
      throw new Error('Email akun pelanggan tidak boleh dikosongkan.');
    }
    await assertUniqueCustomerEmail(input.email, id, current.userId ?? undefined);
  }

  const row = await db.transaction(async (tx) => {
    const updateData: Record<string, unknown> = {};
    const userUpdateData: Record<string, unknown> = {};
    if (input.nama !== undefined) {
      updateData.nama = input.nama;
      userUpdateData.name = input.nama;
    }
    if (input.nik !== undefined) {
      const encrypted = encryptNIK(input.nik);
      updateData.nikEncrypted = encrypted.ciphertext;
      updateData.nikIv = encrypted.iv;
      updateData.nikAuthTag = encrypted.authTag;
      updateData.nikKeyVersion = encrypted.keyVersion;
      updateData.nikHash = hashNIK(input.nik);
    }
    if (input.alamat !== undefined) {
      updateData.alamat = input.alamat;
      userUpdateData.address = input.alamat;
    }
    if (input.rt !== undefined) {
      updateData.rt = input.rt;
      userUpdateData.rt = input.rt;
    }
    if (input.rw !== undefined) {
      updateData.rw = input.rw;
      userUpdateData.rw = input.rw;
    }
    if (input.wilayahId !== undefined) {
      updateData.wilayahId = input.wilayahId;
      userUpdateData.wilayahId = input.wilayahId;
    }
    if (input.kategoriId !== undefined) updateData.kategoriId = input.kategoriId;
    if (input.status !== undefined) {
      updateData.status = input.status;
      if (input.status === PelangganStatus.NONAKTIF) {
        updateData.statusLayanan = StatusLayananPelanggan.NONAKTIF;
      } else if (input.status === PelangganStatus.PINDAH) {
        updateData.statusLayanan = StatusLayananPelanggan.PINDAH;
      }
      userUpdateData.isActive = input.status === PelangganStatus.AKTIF;
    }
    if (input.noTelp !== undefined) {
      const normalizedPhone = input.noTelp ? normalizePhoneNumber(input.noTelp) : null;
      updateData.noTelp = normalizedPhone;
      updateData.noTelpHash = normalizedPhone ? hashPhoneNumber(normalizedPhone) : null;
      userUpdateData.phone = normalizedPhone;
    }
    if (input.email !== undefined) {
      updateData.email = input.email;
      if (current.userId) {
        userUpdateData.email = input.email;
        userUpdateData.emailVerified = false;
      }
    }
    updateData.updatedAt = new Date();
    if (current.userId && Object.keys(userUpdateData).length > 0) {
      await tx
        .update(users)
        .set({ ...userUpdateData, updatedAt: new Date() })
        .where(eq(users.id, current.userId));
      if (userUpdateData.isActive === false) {
        await tx.delete(sessions).where(eq(sessions.userId, current.userId));
      }
    }

    const [updated] = await tx
      .update(pelanggan)
      .set(updateData)
      .where(eq(pelanggan.id, id))
      .returning();

    await withAudit(tx, {
      userId: actorId,
      aksi: 'PELANGGAN_UPDATE',
      entitas: 'pelanggan',
      entitasId: id,
      dataLama: {
        nomorPelanggan: current.nomorPelanggan,
        nama: current.nama,
        status: current.status,
      },
      dataBaru: {
        nomorPelanggan: current.nomorPelanggan,
        nama: input.nama ?? current.nama,
        status: input.status ?? current.status,
      },
    });

    return updated;
  });

  return row as unknown as PelangganRow;
}

export async function updatePelangganStatus(
  id: string,
  status: PelangganStatus,
  actorId: string
): Promise<PelangganRow> {
  const current = await getPelangganById(id);
  if (!current) {
    throw new Error('Pelanggan tidak ditemukan');
  }

  const row = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(pelanggan)
      .set({
        status,
        ...(status === PelangganStatus.NONAKTIF
          ? { statusLayanan: StatusLayananPelanggan.NONAKTIF }
          : status === PelangganStatus.PINDAH
            ? { statusLayanan: StatusLayananPelanggan.PINDAH }
            : {}),
        updatedAt: new Date(),
      })
      .where(eq(pelanggan.id, id))
      .returning();

    if (current.userId) {
      await tx
        .update(users)
        .set({ isActive: status === PelangganStatus.AKTIF, updatedAt: new Date() })
        .where(eq(users.id, current.userId));
      if (status !== PelangganStatus.AKTIF) {
        await tx.delete(sessions).where(eq(sessions.userId, current.userId));
      }
    }

    await withAudit(tx, {
      userId: actorId,
      aksi: 'PELANGGAN_STATUS_UPDATE',
      entitas: 'pelanggan',
      entitasId: id,
      dataLama: { status: current.status },
      dataBaru: { status },
    });

    return updated;
  });

  return row as unknown as PelangganRow;
}

export async function updateStatusLayananPelanggan(
  id: string,
  statusLayanan: StatusLayananPelanggan,
  tanggalMulaiLayanan: string | null,
  tanggalMulaiPenagihan: string | null,
  actorId: string
): Promise<void> {
  await db.transaction(async (tx) => {
    const [current] = await tx
      .select({
        id: pelanggan.id,
        status: pelanggan.status,
        statusLayanan: pelanggan.statusLayanan,
        tanggalMulaiLayanan: pelanggan.tanggalMulaiLayanan,
        tanggalMulaiPenagihan: pelanggan.tanggalMulaiPenagihan,
      })
      .from(pelanggan)
      .where(eq(pelanggan.id, id))
      .for('update')
      .limit(1);

    if (!current) throw new Error('Pelanggan tidak ditemukan.');
    if (
      statusLayanan === StatusLayananPelanggan.AKTIF &&
      current.status !== PelangganStatus.AKTIF
    ) {
      throw new Error('Status pelanggan harus Aktif sebelum layanan dapat diaktifkan.');
    }

    const mulaiLayanan = tanggalMulaiLayanan
      ? new Date(`${tanggalMulaiLayanan}T00:00:00.000Z`)
      : current.tanggalMulaiLayanan;
    const mulaiPenagihan = tanggalMulaiPenagihan
      ? new Date(`${tanggalMulaiPenagihan}T00:00:00.000Z`)
      : current.tanggalMulaiPenagihan;

    if (statusLayanan === StatusLayananPelanggan.AKTIF) {
      if (!tanggalMulaiLayanan || !tanggalMulaiPenagihan) {
        throw new Error('Tanggal mulai layanan dan tanggal mulai penagihan wajib diisi.');
      }
      if (
        !mulaiLayanan ||
        !mulaiPenagihan ||
        !/^\d{4}-\d{2}-\d{2}$/.test(tanggalMulaiLayanan) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(tanggalMulaiPenagihan) ||
        Number.isNaN(mulaiLayanan.getTime()) ||
        Number.isNaN(mulaiPenagihan.getTime()) ||
        mulaiLayanan.toISOString().slice(0, 10) !== tanggalMulaiLayanan ||
        mulaiPenagihan.toISOString().slice(0, 10) !== tanggalMulaiPenagihan
      ) {
        throw new Error('Format tanggal layanan tidak valid.');
      }
      if (mulaiPenagihan < mulaiLayanan) {
        throw new Error('Tanggal mulai penagihan tidak boleh sebelum tanggal mulai layanan.');
      }
    }

    await tx
      .update(pelanggan)
      .set({
        statusLayanan,
        ...(statusLayanan === StatusLayananPelanggan.AKTIF
          ? {
              tanggalMulaiLayanan: mulaiLayanan,
              tanggalMulaiPenagihan: mulaiPenagihan,
              layananDiaktifkanPada: new Date(),
              layananDiaktifkanOleh: actorId,
            }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(pelanggan.id, id));

    await withAudit(tx, {
      userId: actorId,
      aksi: 'PELANGGAN_LAYANAN_STATUS_UPDATE',
      entitas: 'pelanggan',
      entitasId: id,
      dataLama: {
        statusLayanan: current.statusLayanan,
        tanggalMulaiLayanan: current.tanggalMulaiLayanan?.toISOString().slice(0, 10) ?? null,
        tanggalMulaiPenagihan: current.tanggalMulaiPenagihan?.toISOString().slice(0, 10) ?? null,
      },
      dataBaru: {
        statusLayanan,
        tanggalMulaiLayanan: mulaiLayanan?.toISOString().slice(0, 10) ?? null,
        tanggalMulaiPenagihan: mulaiPenagihan?.toISOString().slice(0, 10) ?? null,
      },
    });
  });
}
