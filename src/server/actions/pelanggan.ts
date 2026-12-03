'use server';

import { randomBytes } from 'node:crypto';

import { eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/db';
import { pelanggan, users } from '@/db/schema';
import { auth } from '@/lib/auth';
import { getServerSession } from '@/lib/auth-server';
import { PelangganStatus, StatusLayananPelanggan, Permission } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import {
  createPelanggan,
  listPelanggan,
  updatePelanggan,
  getPelangganById,
  updatePelangganStatus,
  updateStatusLayananPelanggan,
} from '@/server/services/pelanggan';

const createPelangganSchema = z.object({
  nama: z.string().trim().min(1, 'Nama wajib diisi').max(255),
  nik: z
    .string()
    .trim()
    .regex(/^\d{16}$/, 'NIK harus 16 digit'),
  alamat: z.string().trim().min(1, 'Alamat wajib diisi'),
  rt: z.string().trim().min(1, 'RT wajib diisi').max(10),
  rw: z.string().trim().min(1, 'RW wajib diisi').max(10),
  wilayahId: z.string().uuid('Wilayah wajib dipilih'),
  kategoriId: z.string().uuid('Kategori wajib dipilih'),
  noTelp: z
    .string()
    .trim()
    .regex(/^08\d{8,11}$/, 'Nomor telepon harus diawali 08 dan berisi 10–13 digit'),
  email: z
    .string()
    .trim()
    .email('Email tidak valid')
    .max(255)
    .transform((value) => value.toLowerCase()),
  status: z.nativeEnum(PelangganStatus),
});

const pelangganSchema = z.object({
  nomorPelanggan: z.string().trim().min(1, 'Nomor pelanggan wajib diisi').max(20),
  nama: z.string().trim().min(1, 'Nama wajib diisi').max(255),
  nik: z
    .string()
    .trim()
    .regex(/^\d{16}$/, 'NIK harus 16 digit'),
  alamat: z.string().trim().min(1, 'Alamat wajib diisi'),
  rt: z.string().trim().min(1, 'RT wajib diisi').max(10),
  rw: z.string().trim().min(1, 'RW wajib diisi').max(10),
  wilayahId: z.string().uuid('Wilayah wajib dipilih'),
  kategoriId: z.string().uuid('Kategori wajib dipilih'),
  noTelp: z
    .string()
    .trim()
    .regex(/^08\d{8,11}$/, 'Nomor telepon harus diawali 08 dan berisi 10–13 digit')
    .optional()
    .nullable(),
  email: z
    .string()
    .email('Email tidak valid')
    .max(255)
    .transform((value) => value.toLowerCase())
    .optional()
    .nullable(),
  status: z.nativeEnum(PelangganStatus),
});

function isAuthorized(sessionUser: { role: string }): boolean {
  return userHasPermission(sessionUser, Permission.PELANGGAN_UBAH);
}

export async function createPelangganAction(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = createPelangganSchema.safeParse({
    nama: formData.get('nama'),
    nik: formData.get('nik'),
    alamat: formData.get('alamat'),
    rt: formData.get('rt'),
    rw: formData.get('rw'),
    wilayahId: formData.get('wilayahId'),
    kategoriId: formData.get('kategoriId'),
    noTelp: formData.get('noTelp') || null,
    email: formData.get('email') || null,
    status: formData.get('status'),
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  let createdUserId: string | null = null;
  try {
    const [existingCustomerEmail] = await db
      .select({ id: pelanggan.id })
      .from(pelanggan)
      .where(sql`lower(btrim(${pelanggan.email})) = ${parsed.data.email}`)
      .limit(1);
    const [existingEmail] = await db
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(btrim(${users.email})) = ${parsed.data.email}`)
      .limit(1);
    if (existingCustomerEmail || existingEmail) {
      return {
        error: 'Email sudah terdaftar. Pelanggan harus menggunakan akun yang sudah tersedia.',
      };
    }

    const account = await auth.api.signUpEmail({
      body: {
        name: parsed.data.nama,
        email: parsed.data.email,
        password: randomBytes(32).toString('base64url'),
      },
      headers: new Headers(),
    });
    createdUserId = account.user.id;

    const createdCustomer = await createPelanggan(
      {
        ...parsed.data,
        status: parsed.data.status as PelangganStatus,
        noTelp: parsed.data.noTelp,
        email: parsed.data.email,
        userId: createdUserId,
      },
      session.user.id
    );
    revalidatePath('/pelanggan');
    revalidatePath('/pengguna');
    return { success: true, nomorPelanggan: createdCustomer.nomorPelanggan };
  } catch (error) {
    if (createdUserId) {
      await db
        .delete(users)
        .where(eq(users.id, createdUserId))
        .catch(() => undefined);
    }
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal membuat pelanggan' };
  }
}

export async function updatePelangganAction(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const updateSchema = pelangganSchema.omit({ nomorPelanggan: true }).extend({
    nik: z
      .string()
      .trim()
      .regex(/^\d{16}$/, 'NIK harus 16 digit')
      .optional()
      .or(z.literal('')),
  });
  const parsed = updateSchema.safeParse({
    nama: formData.get('nama'),
    nik: formData.get('nik') || '',
    alamat: formData.get('alamat'),
    rt: formData.get('rt'),
    rw: formData.get('rw'),
    wilayahId: formData.get('wilayahId'),
    kategoriId: formData.get('kategoriId'),
    noTelp: formData.get('noTelp') || null,
    email: formData.get('email') || null,
    status: formData.get('status'),
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  try {
    const { nik, ...data } = parsed.data;
    await updatePelanggan(id, { ...data, ...(nik ? { nik } : {}) }, session.user.id);
    revalidatePath('/pelanggan');
    revalidatePath(`/pelanggan/${id}`);
    revalidatePath(`/pelanggan/${id}/edit`);
    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal memperbarui pelanggan' };
  }
}

export async function updatePelangganStatusAction(id: string, status: string) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  try {
    await updatePelangganStatus(id, status as PelangganStatus, session.user.id);
    revalidatePath('/pelanggan');
    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal memperbarui status pelanggan' };
  }
}

export async function updatePelangganServiceAction(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = z
    .object({
      id: z.string().uuid(),
      statusLayanan: z.nativeEnum(StatusLayananPelanggan),
      tanggalMulaiLayanan: z.string().optional(),
      tanggalMulaiPenagihan: z.string().optional(),
    })
    .safeParse({
      id: formData.get('id'),
      statusLayanan: formData.get('statusLayanan'),
      tanggalMulaiLayanan: formData.get('tanggalMulaiLayanan') || undefined,
      tanggalMulaiPenagihan: formData.get('tanggalMulaiPenagihan') || undefined,
    });

  if (!parsed.success) {
    return {
      error: 'Status atau tanggal layanan tidak valid.',
      details: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    await updateStatusLayananPelanggan(
      parsed.data.id,
      parsed.data.statusLayanan,
      parsed.data.tanggalMulaiLayanan ?? null,
      parsed.data.tanggalMulaiPenagihan ?? null,
      session.user.id
    );
    revalidatePath('/pelanggan');
    revalidatePath(`/pelanggan/${parsed.data.id}`);
    revalidatePath('/portal');
    revalidatePath('/tagihan');
    return { success: 'Status layanan berhasil diperbarui.' };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'Gagal memperbarui status layanan.',
    };
  }
}

export async function getPelangganListAction(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  wilayahId?: string;
  kategoriId?: string;
}) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return { rows: [], total: 0 };
  }

  return listPelanggan({
    page: params.page,
    pageSize: params.pageSize,
    search: params.search,
    status: params.status as PelangganStatus | undefined,
    wilayahId: params.wilayahId,
    kategoriId: params.kategoriId,
  });
}

export async function getPelangganDetailAction(id: string) {
  const session = await getServerSession();
  if (!session?.user || !isAuthorized(session.user)) {
    return null;
  }

  return getPelangganById(id);
}
