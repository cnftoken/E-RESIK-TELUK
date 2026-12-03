'use server';

import { and, eq, isNull, ne, or, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/db';
import { tarif, kategori, nomorUrut } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { Permission, TarifStatus } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { withAudit } from '@/server/services/audit';

const createTarifSchema = z
  .object({
    nama: z.string().min(1).max(100),
    kategoriId: z.string().uuid(),
    nominal: z.coerce.number().int().positive(),
    berlakuMulai: z.iso.date(),
    berlakuSampai: z.iso.date().optional().nullable(),
    catatan: z.string().max(1000).optional().nullable(),
    alasan: z.string().trim().min(5).max(1000),
  })
  .refine((data) => !data.berlakuSampai || data.berlakuSampai >= data.berlakuMulai, {
    path: ['berlakuSampai'],
    message: 'Tanggal akhir tidak boleh sebelum tanggal mulai.',
  });

const editTarifSchema = z
  .object({
    nama: z.string().min(1).max(100),
    kategoriId: z.string().uuid(),
    nominal: z.coerce.number().int().positive(),
    berlakuMulai: z.iso.date(),
    berlakuSampai: z.iso.date().optional().nullable(),
    catatan: z.string().max(1000).optional().nullable(),
    alasan: z.string().trim().min(5).max(1000),
  })
  .refine((data) => !data.berlakuSampai || data.berlakuSampai >= data.berlakuMulai, {
    path: ['berlakuSampai'],
    message: 'Tanggal akhir tidak boleh sebelum tanggal mulai.',
  });

const decisionTarifSchema = z.object({
  alasan: z.string().trim().min(5).max(1000),
});

export async function createTarif(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TARIFF_USUL)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = createTarifSchema.safeParse({
    nama: formData.get('nama'),
    kategoriId: formData.get('kategoriId'),
    nominal: formData.get('nominal'),
    berlakuMulai: formData.get('berlakuMulai'),
    berlakuSampai: formData.get('berlakuSampai') || null,
    catatan: formData.get('catatan') || null,
    alasan: formData.get('alasan'),
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  const { nama, kategoriId, nominal, berlakuMulai, berlakuSampai, catatan, alasan } = parsed.data;

  const kat = await db
    .select({ id: kategori.id })
    .from(kategori)
    .where(and(eq(kategori.id, kategoriId), eq(kategori.isActive, true)))
    .limit(1);

  if (kat.length === 0) {
    return { error: 'Kategori tidak ditemukan' };
  }

  let newId: string;
  try {
    newId = await db.transaction(async (tx) => {
      const [sequence] = await tx
        .insert(nomorUrut)
        .values({
          prefix: 'TRF',
          periode: 'TARIF',
          lastNumber: 1,
        })
        .onConflictDoUpdate({
          target: [nomorUrut.prefix, nomorUrut.periode],
          set: { lastNumber: sql`${nomorUrut.lastNumber} + 1` },
        })
        .returning({ lastNumber: nomorUrut.lastNumber });
      const kode = `TRF-${String(sequence.lastNumber).padStart(4, '0')}`;

      const result = await tx
        .insert(tarif)
        .values({
          kode,
          nama,
          kategoriId,
          nominal: BigInt(nominal),
          diusulkanOleh: session.user.id,
          approvedBy: null,
          approvedAt: null,
          status: TarifStatus.DRAFT,
          berlakuMulai: new Date(berlakuMulai),
          berlakuSampai: berlakuSampai ? new Date(berlakuSampai) : null,
          catatan,
        })
        .returning({ id: tarif.id });

      const newId = result[0].id;

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TARIF_CREATE',
        entitas: 'tarif',
        entitasId: newId,
        dataBaru: { kode, nama, kategoriId, nominal, berlakuMulai, berlakuSampai, catatan, alasan },
      });

      return newId;
    });
  } catch {
    return { error: 'Gagal menyimpan tarif' };
  }
  revalidatePath('/tarif');
  return { success: true, id: newId };
}

export async function updateTarif(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TARIFF_USUL)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = editTarifSchema.safeParse({
    nama: formData.get('nama'),
    kategoriId: formData.get('kategoriId'),
    nominal: formData.get('nominal'),
    berlakuMulai: formData.get('berlakuMulai'),
    berlakuSampai: formData.get('berlakuSampai') || null,
    catatan: formData.get('catatan') || null,
    alasan: formData.get('alasan'),
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  const current = await db.select().from(tarif).where(eq(tarif.id, id)).limit(1);

  if (current.length === 0) {
    return { error: 'Tarif tidak ditemukan' };
  }

  const currentTarif = current[0];
  if (currentTarif.status !== TarifStatus.DRAFT && currentTarif.status !== TarifStatus.DITOLAK) {
    return { error: 'Tarif tidak dapat diedit pada status ini' };
  }

  const { nama, kategoriId, nominal, berlakuMulai, berlakuSampai, catatan, alasan } = parsed.data;

  const kat = await db
    .select({ id: kategori.id })
    .from(kategori)
    .where(and(eq(kategori.id, kategoriId), eq(kategori.isActive, true)))
    .limit(1);

  if (kat.length === 0) {
    return { error: 'Kategori tidak ditemukan' };
  }

  try {
    await db.transaction(async (tx) => {
      const [lockedTarif] = await tx
        .select()
        .from(tarif)
        .where(eq(tarif.id, id))
        .for('update')
        .limit(1);
      if (
        !lockedTarif ||
        (lockedTarif.status !== TarifStatus.DRAFT && lockedTarif.status !== TarifStatus.DITOLAK)
      ) {
        throw new Error('Tarif berubah dan tidak lagi dapat diedit. Muat ulang halaman.');
      }

      await tx
        .update(tarif)
        .set({
          nama,
          kategoriId,
          nominal: BigInt(nominal),
          berlakuMulai: new Date(berlakuMulai),
          berlakuSampai: berlakuSampai ? new Date(berlakuSampai) : null,
          catatan,
          diusulkanOleh: session.user.id,
          approvedBy: null,
          approvedAt: null,
          status: TarifStatus.DRAFT,
          updatedAt: new Date(),
        })
        .where(eq(tarif.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TARIF_UPDATE',
        entitas: 'tarif',
        entitasId: id,
        dataLama: {
          nama: lockedTarif.nama,
          kategoriId: lockedTarif.kategoriId,
          nominal: lockedTarif.nominal.toString(),
          berlakuMulai: lockedTarif.berlakuMulai.toISOString(),
          berlakuSampai: lockedTarif.berlakuSampai?.toISOString() ?? null,
          catatan: lockedTarif.catatan,
          status: lockedTarif.status,
          approvedBy: lockedTarif.approvedBy,
          approvedAt: lockedTarif.approvedAt?.toISOString() ?? null,
        },
        dataBaru: {
          nama,
          kategoriId,
          nominal,
          berlakuMulai,
          berlakuSampai,
          catatan,
          status: TarifStatus.DRAFT,
          approvedBy: null,
          approvedAt: null,
          alasan,
        },
      });
    });
  } catch {
    return { error: 'Gagal memperbarui tarif' };
  }
  revalidatePath('/tarif');
  revalidatePath(`/tarif/${id}`);
  return { success: true };
}

export async function approveTarif(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TARIFF_SETUJUI)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = decisionTarifSchema.safeParse({ alasan: formData.get('alasan') });
  if (!parsed.success) return { error: 'Alasan persetujuan wajib diisi (5–1000 karakter).' };

  const current = await db.select().from(tarif).where(eq(tarif.id, id)).limit(1);
  if (current.length === 0) return { error: 'Tarif tidak ditemukan' };

  const currentTarif = current[0];
  if (currentTarif.status !== TarifStatus.MENUNGGU_PERSETUJUAN) {
    return { error: 'Tarif tidak dalam status menunggu persetujuan' };
  }
  if (currentTarif.diusulkanOleh === session.user.id) {
    return { error: 'Pengusul tarif tidak boleh menyetujui usulannya sendiri.' };
  }

  try {
    await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(tarif)
        .set({
          status: TarifStatus.DISETUJUI,
          approvedBy: session.user.id,
          approvedAt: new Date(),
        })
        .where(
          and(
            eq(tarif.id, id),
            eq(tarif.status, TarifStatus.MENUNGGU_PERSETUJUAN),
            or(isNull(tarif.diusulkanOleh), ne(tarif.diusulkanOleh, session.user.id))
          )
        )
        .returning({ id: tarif.id });

      if (!updated) {
        throw new Error('Tarif berubah atau tidak dapat disetujui oleh pengusulnya sendiri.');
      }

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TARIF_APPROVE',
        entitas: 'tarif',
        entitasId: id,
        dataLama: {
          status: currentTarif.status,
          diusulkanOleh: currentTarif.diusulkanOleh,
        },
        dataBaru: {
          status: TarifStatus.DISETUJUI,
          approvedBy: session.user.id,
          alasan: parsed.data.alasan,
        },
      });
    });
  } catch {
    return { error: 'Gagal menyetujui tarif' };
  }

  revalidatePath('/tarif');
  revalidatePath(`/tarif/${id}`);
  return { success: true };
}

export async function rejectTarif(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TARIFF_SETUJUI)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = decisionTarifSchema.safeParse({
    alasan: formData.get('alasan'),
  });
  if (!parsed.success) return { error: 'Alasan penolakan wajib diisi (5–1000 karakter).' };

  const current = await db.select().from(tarif).where(eq(tarif.id, id)).limit(1);
  if (current.length === 0) return { error: 'Tarif tidak ditemukan' };

  const currentTarif = current[0];
  if (currentTarif.status !== TarifStatus.MENUNGGU_PERSETUJUAN) {
    return { error: 'Tarif tidak dalam status menunggu persetujuan' };
  }
  if (currentTarif.diusulkanOleh === session.user.id) {
    return { error: 'Pengusul tarif tidak boleh menolak usulannya sendiri.' };
  }

  try {
    await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(tarif)
        .set({
          status: TarifStatus.DITOLAK,
          approvedBy: session.user.id,
          approvedAt: new Date(),
          catatan:
            `${currentTarif.catatan ?? ''}\n\n--- Penolakan ---\n${parsed.data.alasan}`.trim(),
        })
        .where(
          and(
            eq(tarif.id, id),
            eq(tarif.status, TarifStatus.MENUNGGU_PERSETUJUAN),
            or(isNull(tarif.diusulkanOleh), ne(tarif.diusulkanOleh, session.user.id))
          )
        )
        .returning({ id: tarif.id });

      if (!updated) {
        throw new Error('Tarif berubah atau tidak dapat diputuskan oleh pengusulnya sendiri.');
      }

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TARIF_REJECT',
        entitas: 'tarif',
        entitasId: id,
        dataLama: {
          status: currentTarif.status,
          diusulkanOleh: currentTarif.diusulkanOleh,
        },
        dataBaru: { status: TarifStatus.DITOLAK, alasan: parsed.data.alasan },
      });
    });
  } catch {
    return { error: 'Gagal menolak tarif' };
  }

  revalidatePath('/tarif');
  revalidatePath(`/tarif/${id}`);
  return { success: true };
}

export async function submitForApproval(id: string) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TARIFF_USUL)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const current = await db.select().from(tarif).where(eq(tarif.id, id)).limit(1);

  if (current.length === 0) {
    return { error: 'Tarif tidak ditemukan' };
  }

  const currentTarif = current[0];
  if (currentTarif.status !== TarifStatus.DRAFT && currentTarif.status !== TarifStatus.DITOLAK) {
    return { error: 'Hanya tarif Draft atau Ditolak yang dapat diajukan' };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(tarif)
        .set({
          status: TarifStatus.MENUNGGU_PERSETUJUAN,
          diusulkanOleh: session.user.id,
          approvedBy: null,
          approvedAt: null,
        })
        .where(eq(tarif.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TARIF_SUBMIT',
        entitas: 'tarif',
        entitasId: id,
        dataLama: {
          status: currentTarif.status,
          approvedBy: currentTarif.approvedBy,
          approvedAt: currentTarif.approvedAt?.toISOString() ?? null,
        },
        dataBaru: {
          status: TarifStatus.MENUNGGU_PERSETUJUAN,
          approvedBy: null,
          approvedAt: null,
        },
      });

      revalidatePath('/tarif');
      revalidatePath(`/tarif/${id}`);
    });
  } catch {
    return { error: 'Gagal mengajukan tarif' };
  }

  return { success: true };
}
