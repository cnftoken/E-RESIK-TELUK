'use server';

import { eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { db } from '@/db';
import { tarif, kategori, nomorUrut } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { TarifStatus } from '@/lib/domain';
import { withAudit } from '@/server/services/audit';

const createTarifSchema = z.object({
  kode: z.string().min(1),
  nama: z.string().min(1).max(100),
  kategoriId: z.string().uuid(),
  nominal: z.coerce.number().int().nonnegative(),
  berlakuMulai: z.string().datetime(),
  berlakuSampai: z.string().datetime().optional().nullable(),
  catatan: z.string().max(1000).optional().nullable(),
});

const editTarifSchema = z.object({
  nama: z.string().min(1).max(100),
  kategoriId: z.string().uuid(),
  nominal: z.coerce.number().int().nonnegative(),
  berlakuMulai: z.string().datetime(),
  berlakuSampai: z.string().datetime().optional().nullable(),
  catatan: z.string().max(1000).optional().nullable(),
});

const rejectTarifSchema = z.object({
  alasan: z.string().min(1).max(1000),
});

export async function createTarif(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN'].includes(session.user.role)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = createTarifSchema.safeParse({
    kode: formData.get('kode'),
    nama: formData.get('nama'),
    kategoriId: formData.get('kategoriId'),
    nominal: formData.get('nominal'),
    berlakuMulai: formData.get('berlakuMulai'),
    berlakuSampai: formData.get('berlakuSampai') || null,
    catatan: formData.get('catatan') || null,
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  const { kode, nama, kategoriId, nominal, berlakuMulai, berlakuSampai, catatan } = parsed.data;

  const existingKode = await db
    .select({ id: tarif.id })
    .from(tarif)
    .where(eq(tarif.kode, kode))
    .limit(1);

  if (existingKode.length > 0) {
    return { error: 'Kode tarif sudah digunakan' };
  }

  const kat = await db
    .select({ id: kategori.id })
    .from(kategori)
    .where(eq(kategori.id, kategoriId))
    .limit(1);

  if (kat.length === 0) {
    return { error: 'Kategori tidak ditemukan' };
  }

  try {
    await db.transaction(async (tx) => {
      const result = await tx
        .insert(tarif)
        .values({
          kode,
          nama,
          kategoriId,
          nominal: BigInt(nominal),
          status: TarifStatus.DRAFT,
          berlakuMulai: new Date(berlakuMulai),
          berlakuSampai: berlakuSampai ? new Date(berlakuSampai) : null,
          catatan,
        })
        .returning({ id: tarif.id });

      const newId = result[0].id;

      await tx
        .insert(nomorUrut)
        .values({
          prefix: 'TRF',
          periode: 'TARIF',
          lastNumber: 1,
        })
        .onConflictDoUpdate({
          target: [nomorUrut.prefix, nomorUrut.periode],
          set: { lastNumber: sql`${nomorUrut.lastNumber} + 1` },
        });

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TARIF_CREATE',
        entitas: 'tarif',
        entitasId: newId,
        dataBaru: { kode, nama, kategoriId, nominal, berlakuMulai, berlakuSampai, catatan },
      });

      revalidatePath('/tarif');
      redirect(`/tarif/${newId}`);
    });
  } catch (error) {
    console.error('Create tarif error:', error);
    return { error: 'Gagal menyimpan tarif' };
  }
}

export async function updateTarif(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN'].includes(session.user.role)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = editTarifSchema.safeParse({
    nama: formData.get('nama'),
    kategoriId: formData.get('kategoriId'),
    nominal: formData.get('nominal'),
    berlakuMulai: formData.get('berlakuMulai'),
    berlakuSampai: formData.get('berlakuSampai') || null,
    catatan: formData.get('catatan') || null,
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  const current = await db.select().from(tarif).where(eq(tarif.id, id)).limit(1);

  if (current.length === 0) {
    return { error: 'Tarif tidak ditemukan' };
  }

  const currentTarif = current[0];
  if (currentTarif.status !== 'DRAFT' && currentTarif.status !== 'DITOLAK') {
    return { error: 'Tarif tidak dapat diedit pada status ini' };
  }

  const { nama, kategoriId, nominal, berlakuMulai, berlakuSampai, catatan } = parsed.data;

  const kat = await db
    .select({ id: kategori.id })
    .from(kategori)
    .where(eq(kategori.id, kategoriId))
    .limit(1);

  if (kat.length === 0) {
    return { error: 'Kategori tidak ditemukan' };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(tarif)
        .set({
          nama,
          kategoriId,
          nominal: BigInt(nominal),
          berlakuMulai: new Date(berlakuMulai),
          berlakuSampai: berlakuSampai ? new Date(berlakuSampai) : null,
          catatan,
          status: TarifStatus.DRAFT,
        })
        .where(eq(tarif.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TARIF_UPDATE',
        entitas: 'tarif',
        entitasId: id,
        dataLama: {
          nama: currentTarif.nama,
          kategoriId: currentTarif.kategoriId,
          nominal: currentTarif.nominal.toString(),
          berlakuMulai: currentTarif.berlakuMulai.toISOString(),
          berlakuSampai: currentTarif.berlakuSampai?.toISOString() ?? null,
          catatan: currentTarif.catatan,
          status: currentTarif.status,
        },
        dataBaru: {
          nama,
          kategoriId,
          nominal,
          berlakuMulai,
          berlakuSampai,
          catatan,
          status: TarifStatus.DRAFT,
        },
      });

      revalidatePath('/tarif');
      revalidatePath(`/tarif/${id}`);
      redirect(`/tarif/${id}`);
    });
  } catch (error) {
    console.error('Update tarif error:', error);
    return { error: 'Gagal memperbarui tarif' };
  }
}

export async function approveTarif(id: string) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN'].includes(session.user.role)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const current = await db.select().from(tarif).where(eq(tarif.id, id)).limit(1);

  if (current.length === 0) {
    return { error: 'Tarif tidak ditemukan' };
  }

  const currentTarif = current[0];
  if (currentTarif.status !== 'MENUNGGU_PERSETUJUAN') {
    return { error: 'Tarif tidak dalam status menunggu persetujuan' };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(tarif)
        .set({
          status: TarifStatus.DISETUJUI,
          approvedBy: session.user.id,
          approvedAt: new Date(),
        })
        .where(eq(tarif.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TARIF_APPROVE',
        entitas: 'tarif',
        entitasId: id,
        dataLama: { status: currentTarif.status },
        dataBaru: { status: TarifStatus.DISETUJUI, approvedBy: session.user.id },
      });

      revalidatePath('/tarif');
      revalidatePath(`/tarif/${id}`);
    });
  } catch (error) {
    console.error('Approve tarif error:', error);
    return { error: 'Gagal menyetujui tarif' };
  }

  redirect(`/tarif/${id}`);
}

export async function rejectTarif(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN'].includes(session.user.role)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = rejectTarifSchema.safeParse({
    alasan: formData.get('alasan'),
  });

  if (!parsed.success) {
    return { error: 'Alasan penolakan wajib diisi' };
  }

  const current = await db.select().from(tarif).where(eq(tarif.id, id)).limit(1);

  if (current.length === 0) {
    return { error: 'Tarif tidak ditemukan' };
  }

  const currentTarif = current[0];
  if (currentTarif.status !== 'MENUNGGU_PERSETUJUAN') {
    return { error: 'Tarif tidak dalam status menunggu persetujuan' };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(tarif)
        .set({
          status: TarifStatus.DITOLAK,
          approvedBy: session.user.id,
          approvedAt: new Date(),
          catatan:
            `${currentTarif.catatan ?? ''}\n\n--- Penolakan ---\n${parsed.data.alasan}`.trim(),
        })
        .where(eq(tarif.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TARIF_REJECT',
        entitas: 'tarif',
        entitasId: id,
        dataLama: { status: currentTarif.status },
        dataBaru: { status: TarifStatus.DITOLAK, alasan: parsed.data.alasan },
      });

      revalidatePath('/tarif');
      revalidatePath(`/tarif/${id}`);
    });
  } catch (error) {
    console.error('Reject tarif error:', error);
    return { error: 'Gagal menolak tarif' };
  }

  redirect(`/tarif/${id}`);
}

export async function submitForApproval(id: string) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN'].includes(session.user.role)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const current = await db.select().from(tarif).where(eq(tarif.id, id)).limit(1);

  if (current.length === 0) {
    return { error: 'Tarif tidak ditemukan' };
  }

  const currentTarif = current[0];
  if (currentTarif.status !== 'DRAFT' && currentTarif.status !== 'DITOLAK') {
    return { error: 'Hanya tarif Draft atau Ditolak yang dapat diajukan' };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(tarif)
        .set({
          status: TarifStatus.MENUNGGU_PERSETUJUAN,
        })
        .where(eq(tarif.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TARIF_SUBMIT',
        entitas: 'tarif',
        entitasId: id,
        dataLama: { status: currentTarif.status },
        dataBaru: { status: TarifStatus.MENUNGGU_PERSETUJUAN },
      });

      revalidatePath('/tarif');
      revalidatePath(`/tarif/${id}`);
    });
  } catch (error) {
    console.error('Submit tarif error:', error);
    return { error: 'Gagal mengajukan tarif' };
  }

  redirect(`/tarif/${id}`);
}
