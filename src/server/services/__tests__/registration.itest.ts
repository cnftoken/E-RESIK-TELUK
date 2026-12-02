import { createHmac, randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '@/db';
import {
  auditLog,
  kategori,
  pelanggan,
  registrationAttempt,
  sessions,
  userRegistrationRequest,
  users,
  wilayah,
} from '@/db/schema';
import { env } from '@/env';
import { encryptNIK } from '@/lib/crypto';
import { PendaftaranWargaStatus, UserRole } from '@/lib/domain';
import {
  reviewResidentRegistration,
  submitResidentRegistration,
} from '@/server/services/registration';

const actorId = randomUUID();
const applicantIds = [randomUUID(), randomUUID()];
const customerIds = [randomUUID(), randomUUID(), randomUUID()];
const requestIds = [randomUUID(), randomUUID()];
const fixtureKey = randomUUID().slice(0, 8);
const submissionEmail = `registration-submission-${fixtureKey}@example.test`;
const submissionCustomerNumber = `REG-${fixtureKey}-2`;
const regionId = randomUUID();
const categoryId = randomUUID();

beforeAll(async () => {
  const encryptedNIK = encryptNIK('1234567890123456');
  await db.insert(wilayah).values({
    id: regionId,
    kode: `REG-${fixtureKey}`,
    nama: 'Wilayah Registrasi Uji',
  });
  await db.insert(kategori).values({
    id: categoryId,
    kode: `REG-${fixtureKey}`,
    nama: 'Kategori Registrasi Uji',
  });
  await db.insert(users).values([
    {
      id: actorId,
      email: `registration-manager-${fixtureKey}@example.test`,
      name: 'Admin Registrasi Uji',
      role: UserRole.SEKRETARIS,
      isActive: true,
    },
    ...applicantIds.map((id, index) => ({
      id,
      email: `registration-applicant-${fixtureKey}-${index}@example.test`,
      name: `Warga Uji ${index}`,
      role: UserRole.WARGA,
      isActive: false,
    })),
  ]);
  await db.insert(pelanggan).values(
    customerIds.map((id, index) => ({
      id,
      nomorPelanggan: `REG-${fixtureKey}-${index}`,
      nama: `Pelanggan Uji ${index}`,
      nikEncrypted: encryptedNIK.ciphertext,
      nikIv: encryptedNIK.iv,
      nikAuthTag: encryptedNIK.authTag,
      nikKeyVersion: encryptedNIK.keyVersion,
      alamat: 'Alamat Uji',
      rt: '001',
      rw: '001',
      wilayahId: regionId,
      kategoriId: categoryId,
    }))
  );
  await db.insert(userRegistrationRequest).values(
    requestIds.map((id, index) => ({
      id,
      userId: applicantIds[index],
      pelangganId: customerIds[index],
      status: PendaftaranWargaStatus.PENDING,
    }))
  );
});

afterAll(async () => {
  await db.delete(auditLog).where(eq(auditLog.userId, actorId));
  for (const id of customerIds) {
    await db.delete(userRegistrationRequest).where(eq(userRegistrationRequest.pelangganId, id));
  }
  for (const id of customerIds) {
    await db.delete(pelanggan).where(eq(pelanggan.id, id));
  }
  for (const id of applicantIds) {
    await db.delete(users).where(eq(users.id, id));
  }
  await db.delete(users).where(eq(users.email, submissionEmail));
  await db
    .delete(registrationAttempt)
    .where(
      eq(
        registrationAttempt.customerKeyHash,
        createHmac('sha256', env.BETTER_AUTH_SECRET)
          .update(submissionCustomerNumber.toUpperCase())
          .digest('hex')
      )
    );
  await db.delete(users).where(eq(users.id, actorId));
  await db.delete(kategori).where(eq(kategori.id, categoryId));
  await db.delete(wilayah).where(eq(wilayah.id, regionId));
});

describe('resident registration review', () => {
  it('creates an inactive, unlinked account for administrator review', async () => {
    const result = await submitResidentRegistration(
      {
        name: 'Warga Pendaftar Uji',
        email: submissionEmail,
        password: 'secure-password',
        nomorPelanggan: submissionCustomerNumber,
        nik: '1234567890123456',
      },
      new Headers()
    );
    const [applicant] = await db.select().from(users).where(eq(users.email, submissionEmail));
    const [request] = await db
      .select()
      .from(userRegistrationRequest)
      .where(eq(userRegistrationRequest.pelangganId, customerIds[2]));
    const [customer] = await db.select().from(pelanggan).where(eq(pelanggan.id, customerIds[2]));
    const createdSessions = await db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, applicant?.id ?? ''));

    expect(result).toHaveProperty('success');
    expect(applicant.isActive).toBe(false);
    expect(request.status).toBe(PendaftaranWargaStatus.PENDING);
    expect(customer.userId).toBeNull();
    expect(createdSessions).toHaveLength(0);
  });

  it('links the customer and activates the account in one approval', async () => {
    await reviewResidentRegistration(
      requestIds[0],
      PendaftaranWargaStatus.APPROVED,
      actorId,
      UserRole.SEKRETARIS
    );

    const [request] = await db
      .select()
      .from(userRegistrationRequest)
      .where(eq(userRegistrationRequest.id, requestIds[0]));
    const [applicant] = await db.select().from(users).where(eq(users.id, applicantIds[0]));
    const [customer] = await db.select().from(pelanggan).where(eq(pelanggan.id, customerIds[0]));

    expect(request.status).toBe(PendaftaranWargaStatus.APPROVED);
    expect(request.reviewedBy).toBe(actorId);
    expect(applicant.isActive).toBe(true);
    expect(customer.userId).toBe(applicantIds[0]);
    expect(customer.verifiedBy).toBe(actorId);
  });

  it('deletes the inactive account and preserves a rejected decision', async () => {
    await reviewResidentRegistration(
      requestIds[1],
      PendaftaranWargaStatus.REJECTED,
      actorId,
      UserRole.SEKRETARIS
    );

    const [request] = await db
      .select()
      .from(userRegistrationRequest)
      .where(eq(userRegistrationRequest.id, requestIds[1]));
    const applicant = await db.select().from(users).where(eq(users.id, applicantIds[1]));

    expect(request.status).toBe(PendaftaranWargaStatus.REJECTED);
    expect(request.userId).toBeNull();
    expect(request.reviewedBy).toBe(actorId);
    expect(applicant).toHaveLength(0);
  });

  it('rejects approval by a role without user-management permission', async () => {
    await expect(
      reviewResidentRegistration(
        requestIds[0],
        PendaftaranWargaStatus.APPROVED,
        actorId,
        UserRole.BENDAHARA
      )
    ).rejects.toThrow('Tidak berhak mengelola pendaftaran warga');
  });
});
