'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { db } from '@/db';
import { getServerSession } from '@/lib/auth-server';
import { Permission, PengumumanJenis } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { getAllowedPengumumanJenis } from '@/server/auth/page-access';
import { withAudit } from '@/server/services/audit';
import {
  archivePengumuman,
  createPengumuman,
  getPengumuman,
  publishPengumuman,
} from '@/server/services/pengumuman';

const createSchema = z.object({
  judul: z.string().min(1).max(255),
  konten: z.string().min(1),
  jenis: z.nativeEnum(PengumumanJenis),
  prioritas: z.coerce.number().int().min(0).max(100),
  targetWilayahId: z.string().uuid().optional().nullable(),
  targetKategoriId: z.string().uuid().optional().nullable(),
  expiredAt: z.string().datetime().optional().nullable(),
});

export async function createPengumumanAction(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PENGUMUMAN_TULIS)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = createSchema.safeParse({
    judul: formData.get('judul'),
    konten: formData.get('konten'),
    jenis: formData.get('jenis'),
    prioritas: formData.get('prioritas') ?? 0,
    targetWilayahId: formData.get('targetWilayahId') || null,
    targetKategoriId: formData.get('targetKategoriId') || null,
    expiredAt: formData.get('expiredAt') || null,
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  const allowedJenis = getAllowedPengumumanJenis(session.user);
  if (!allowedJenis.includes(parsed.data.jenis)) {
    return { error: 'Jenis pengumuman berada di luar kewenangan akun Anda.' };
  }
  const input = parsed.data;

  let id: string;
  try {
    id = await db.transaction(async (tx) => {
      const newId = await createPengumuman({
        judul: input.judul,
        konten: input.konten,
        jenis: input.jenis,
        prioritas: input.prioritas,
        targetWilayahId: input.targetWilayahId,
        targetKategoriId: input.targetKategoriId,
        expiredAt: input.expiredAt ? new Date(input.expiredAt) : null,
      });

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'PENGUMUMAN_CREATE',
        entitas: 'pengumuman',
        entitasId: newId,
        dataBaru: {
          judul: input.judul,
          jenis: input.jenis,
          prioritas: input.prioritas,
          targetWilayahId: input.targetWilayahId,
          targetKategoriId: input.targetKategoriId,
          expiredAt: input.expiredAt,
        },
      });

      return newId;
    });
  } catch {
    return { error: 'Gagal menyimpan pengumuman' };
  }
  revalidatePath('/pengumuman');
  redirect(`/pengumuman/${id}`);
}

export async function publishPengumumanAction(id: string): Promise<void> {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PENGUMUMAN_TULIS)) {
    redirect('/dashboard');
  }

  const row = await getPengumuman(id);
  if (!row || !getAllowedPengumumanJenis(session.user).includes(row.jenis as PengumumanJenis)) {
    redirect('/pengumuman');
  }
  try {
    await db.transaction(async (tx) => {
      await publishPengumuman(id);
      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'PENGUMUMAN_PUBLISH',
        entitas: 'pengumuman',
        entitasId: id,
        dataBaru: { isPublished: true },
      });
    });
    revalidatePath('/pengumuman');
    revalidatePath(`/pengumuman/${id}`);
  } catch {
    redirect(`/pengumuman/${id}?error=publish`);
  }

  redirect(`/pengumuman/${id}`);
}

export async function archivePengumumanAction(id: string): Promise<void> {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PENGUMUMAN_TULIS)) {
    redirect('/dashboard');
  }

  const row = await getPengumuman(id);
  if (!row || !getAllowedPengumumanJenis(session.user).includes(row.jenis as PengumumanJenis)) {
    redirect('/pengumuman');
  }
  try {
    await db.transaction(async (tx) => {
      await archivePengumuman(id);
      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'PENGUMUMAN_ARCHIVE',
        entitas: 'pengumuman',
        entitasId: id,
        dataBaru: { archived: true },
      });
    });
    revalidatePath('/pengumuman');
    revalidatePath(`/pengumuman/${id}`);
  } catch {
    redirect(`/pengumuman/${id}?error=archive`);
  }

  redirect('/pengumuman');
}
