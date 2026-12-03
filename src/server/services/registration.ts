import { createHmac } from 'node:crypto';

import { and, eq, isNull, lt, sql } from 'drizzle-orm';

import { db } from '@/db';
import { kategori, pelanggan, registrationAttempt, sessions, users, wilayah } from '@/db/schema';
import { env } from '@/env';
import { auth } from '@/lib/auth';
import { RATE_LIMIT } from '@/lib/config';
import {
  decryptNIK,
  encryptNIK,
  hashNIK,
  hashPhoneNumber,
  normalizePhoneNumber,
} from '@/lib/crypto';
import { PelangganStatus, UserRole } from '@/lib/domain';
import { withAudit } from '@/server/services/audit';
import { generateNomorPelanggan } from '@/server/services/nomor-pelanggan';

export interface ResidentRegistrationInput {
  name: string;
  nik: string;
  alamat: string;
  rt: string;
  rw: string;
  wilayahId: string;
  kategoriId: string;
  noTelp: string;
  email: string;
  password: string;
}

function registrationKeyHash(phone: string): string {
  return createHmac('sha256', env.BETTER_AUTH_SECRET).update(`registration:${phone}`).digest('hex');
}

async function consumeRegistrationAttempt(phone: string): Promise<boolean> {
  const now = new Date();
  const resetBefore = new Date(now.getTime() - RATE_LIMIT.register.windowMs);
  const keyHash = registrationKeyHash(phone);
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

async function hasLegacyNIK(nik: string): Promise<boolean> {
  const legacyRows = await db
    .select({
      ciphertext: pelanggan.nikEncrypted,
      iv: pelanggan.nikIv,
      authTag: pelanggan.nikAuthTag,
      keyVersion: pelanggan.nikKeyVersion,
    })
    .from(pelanggan)
    .where(isNull(pelanggan.nikHash));
  for (const row of legacyRows) {
    try {
      if (
        decryptNIK({
          ciphertext: row.ciphertext,
          iv: row.iv,
          authTag: row.authTag,
          keyVersion: row.keyVersion,
        }) === nik
      )
        return true;
    } catch {
      throw new Error('Data NIK pelanggan lama tidak dapat diverifikasi. Hubungi administrator.');
    }
  }
  return false;
}

async function hasLegacyPhone(phone: string): Promise<boolean> {
  const rows = await db
    .select({ noTelp: pelanggan.noTelp })
    .from(pelanggan)
    .where(isNull(pelanggan.noTelpHash));
  return rows.some(({ noTelp }) => {
    if (!noTelp) return false;
    try {
      return normalizePhoneNumber(noTelp) === phone;
    } catch {
      return noTelp.replace(/\D/g, '') === phone;
    }
  });
}

export async function submitResidentRegistration(
  input: ResidentRegistrationInput,
  requestHeaders: Headers
): Promise<{ success: string } | { error: string }> {
  const phone = normalizePhoneNumber(input.noTelp);
  const nikHash = hashNIK(input.nik);
  const phoneHash = hashPhoneNumber(phone);
  const encryptedNIK = encryptNIK(input.nik);

  const [validCategory] = await db
    .select({ id: kategori.id })
    .from(kategori)
    .where(and(eq(kategori.id, input.kategoriId), eq(kategori.isActive, true)))
    .limit(1);
  if (!validCategory) return { error: 'Kategori pelanggan tidak tersedia atau sudah nonaktif.' };

  const [validRegion] = await db
    .select({ id: wilayah.id })
    .from(wilayah)
    .where(and(eq(wilayah.id, input.wilayahId), eq(wilayah.isActive, true)))
    .limit(1);
  if (!validRegion) return { error: 'Wilayah tidak tersedia atau sudah nonaktif.' };

  if (!(await consumeRegistrationAttempt(phone))) {
    return { error: 'Terlalu banyak percobaan pendaftaran. Silakan coba kembali dalam 15 menit.' };
  }

  const [existingPhone] = await db
    .select({ id: pelanggan.id })
    .from(pelanggan)
    .where(eq(pelanggan.noTelpHash, phoneHash))
    .limit(1);
  if (existingPhone || (await hasLegacyPhone(phone))) {
    return {
      error:
        'Nomor telepon sudah tercatat pada data pelanggan. Silakan login jika sudah memiliki akun; jika belum atau lupa password, hubungi admin.',
    };
  }

  const [existingNIK] = await db
    .select({ id: pelanggan.id })
    .from(pelanggan)
    .where(eq(pelanggan.nikHash, nikHash))
    .limit(1);
  if (existingNIK || (await hasLegacyNIK(input.nik))) {
    return {
      error:
        'Data pelanggan dengan NIK ini sudah tercatat. Silakan login jika sudah memiliki akun; jika belum atau lupa password, hubungi admin.',
    };
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const [existingCustomerEmail] = await db
    .select({ id: pelanggan.id })
    .from(pelanggan)
    .where(sql`lower(btrim(${pelanggan.email})) = ${normalizedEmail}`)
    .limit(1);
  const [existingEmail] = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(btrim(${users.email})) = ${normalizedEmail}`)
    .limit(1);
  if (existingCustomerEmail || existingEmail)
    return {
      error:
        'Email sudah tercatat pada data pelanggan atau akun. Silakan login jika sudah memiliki akun; jika belum atau lupa password, hubungi admin.',
    };

  const created = await auth.api.signUpEmail({
    body: { name: input.name, email: normalizedEmail, password: input.password },
    headers: requestHeaders,
  });

  let nomorPelanggan = '';
  try {
    await db.transaction(async (tx) => {
      nomorPelanggan = await generateNomorPelanggan(tx);
      const [customer] = await tx
        .insert(pelanggan)
        .values({
          nomorPelanggan,
          nama: input.name,
          nikEncrypted: encryptedNIK.ciphertext,
          nikIv: encryptedNIK.iv,
          nikAuthTag: encryptedNIK.authTag,
          nikKeyVersion: encryptedNIK.keyVersion,
          nikHash,
          alamat: input.alamat,
          rt: input.rt,
          rw: input.rw,
          wilayahId: input.wilayahId,
          kategoriId: input.kategoriId,
          status: PelangganStatus.AKTIF,
          noTelp: phone,
          noTelpHash: phoneHash,
          email: normalizedEmail,
          userId: created.user.id,
        })
        .returning({ id: pelanggan.id });

      await tx
        .update(users)
        .set({
          role: UserRole.WARGA,
          nikEncrypted: encryptedNIK.ciphertext,
          nikIv: encryptedNIK.iv,
          nikAuthTag: encryptedNIK.authTag,
          nikKeyVersion: encryptedNIK.keyVersion,
          phone,
          address: input.alamat,
          rt: input.rt,
          rw: input.rw,
          wilayahId: input.wilayahId,
          isActive: true,
          updatedAt: new Date(),
        })
        .where(eq(users.id, created.user.id));

      await tx.delete(sessions).where(eq(sessions.userId, created.user.id));
      await withAudit(tx, {
        userId: created.user.id,
        aksi: 'PELANGGAN_REGISTER_MANDIRI',
        entitas: 'pelanggan',
        entitasId: customer.id,
        dataBaru: {
          nomorPelanggan,
          nama: input.name,
          nikLast4: input.nik.slice(-4),
          wilayahId: input.wilayahId,
          kategoriId: input.kategoriId,
          status: PelangganStatus.AKTIF,
          userId: created.user.id,
        },
      });
    });
  } catch (error) {
    await db
      .delete(users)
      .where(eq(users.id, created.user.id))
      .catch(() => undefined);
    if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
      throw new Error(
        'Data pelanggan sudah tercatat. Silakan login jika sudah memiliki akun; jika belum atau lupa password, hubungi admin.'
      );
    }
    throw error;
  }

  return {
    success: `Pendaftaran berhasil. Nomor pelanggan Anda: ${nomorPelanggan}. Akun sudah aktif, silakan login.`,
  };
}
