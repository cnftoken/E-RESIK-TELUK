'use server';

import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/db';
import { pelanggan, permintaanPersetujuan, tagihan } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { Permission, TagihanStatus, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { withAudit } from '@/server/services/audit';
import { generateTagihanForPeriod } from '@/server/services/tagihan';
import { createTagihanDraft, publishTagihan } from '@/server/services/tagihan';

const generateTagihanSchema = z.object({
  periode: z.string().regex(/^\d{4}-\d{2}$/),
  jatuhTempo: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  wilayahId: z.string().uuid().optional().nullable(),
  kategoriId: z.string().uuid().optional().nullable(),
});

export async function generateTagihan(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TAGIHAN_GENERATE)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = generateTagihanSchema.safeParse({
    periode: formData.get('periode'),
    jatuhTempo: formData.get('jatuhTempo') || undefined,
    wilayahId: formData.get('wilayahId') || null,
    kategoriId: formData.get('kategoriId') || null,
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  const { periode, jatuhTempo, wilayahId, kategoriId } = parsed.data;
  const isFeeOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const assignedWilayahId = isFeeOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFeeOfficer && !assignedWilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  try {
    const result = await generateTagihanForPeriod({
      periode,
      jatuhTempo,
      wilayahId: assignedWilayahId ?? wilayahId,
      kategoriId,
      actorId: session.user.id,
    });

    revalidatePath('/tagihan');
    revalidatePath('/dashboard');

    if ('error' in result) {
      return { error: result.message };
    }

    return { success: result.message };
  } catch {
    return { error: 'Gagal generate tagihan' };
  }
}

const createDraftSchema = z.object({
  pelangganId: z.string().uuid('Pelanggan wajib dipilih'),
  tarifId: z.string().uuid('Tarif wajib dipilih'),
  periode: z.string().regex(/^\d{4}-\d{2}$/),
  nominal: z.string().transform((val) => BigInt(val)),
  jatuhTempo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sumber: z.enum(['otomatis', 'manual', 'migrasi']).optional(),
});

export async function createTagihanDraftAction(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TAGIHAN_GENERATE)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = createDraftSchema.safeParse({
    pelangganId: formData.get('pelangganId'),
    tarifId: formData.get('tarifId'),
    periode: formData.get('periode'),
    nominal: formData.get('nominal'),
    jatuhTempo: formData.get('jatuhTempo'),
    sumber: formData.get('sumber') || 'manual',
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }
  const isFeeOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFeeOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFeeOfficer && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  try {
    await createTagihanDraft({
      ...parsed.data,
      jatuhTempo: new Date(parsed.data.jatuhTempo),
      actorId: session.user.id,
      wilayahId,
    });

    revalidatePath('/tagihan');
    revalidatePath('/dashboard');

    return { success: 'Tagihan draf berhasil dibuat' };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal membuat tagihan draf' };
  }
}

export async function publishTagihanAction(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TAGIHAN_TERBITKAN)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const id = formData.get('id');
  if (typeof id !== 'string') {
    return { error: 'ID tagihan tidak valid' };
  }
  const isFeeOfficer = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isFeeOfficer ? (session.user.wilayahId ?? undefined) : undefined;
  if (isFeeOfficer && !wilayahId) {
    return { error: 'Wilayah belum ditetapkan untuk akun petugas ini.' };
  }

  try {
    await publishTagihan({ id, actorId: session.user.id, wilayahId });

    revalidatePath('/tagihan');
    revalidatePath('/dashboard');

    return { success: 'Tagihan berhasil diterbitkan' };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    return { error: 'Gagal menerbitkan tagihan' };
  }
}

const cancelSchema = z.object({
  id: z.string().uuid(),
  alasan: z.string().trim().min(5, 'Alasan wajib diisi minimal 5 karakter').max(1000),
});

export async function cancelTagihanAction(formData: FormData) {
  const session = await getServerSession();
  if (
    !session?.user ||
    session.user.role !== UserRole.SEKSI_IURAN ||
    !userHasPermission(session.user, Permission.TAGIHAN_AJUKAN_BATAL)
  ) {
    return { error: 'Hanya Seksi Iuran yang dapat mengajukan pembatalan tagihan.' };
  }

  const parsed = cancelSchema.safeParse({
    id: formData.get('id'),
    alasan: formData.get('alasan'),
  });
  if (!parsed.success) return { error: 'ID tagihan dan alasan pembatalan wajib valid.' };
  if (!session.user.wilayahId) return { error: 'Wilayah belum ditetapkan untuk akun Seksi Iuran.' };

  try {
    const result = await db.transaction(async (tx) => {
      const [invoice] = await tx
        .select()
        .from(tagihan)
        .where(eq(tagihan.id, parsed.data.id))
        .for('update')
        .limit(1);
      if (!invoice) return { error: 'Tagihan tidak ditemukan.' } as const;
      if (invoice.status !== TagihanStatus.TERBIT || invoice.dibayar > 0n) {
        return { error: 'Hanya tagihan terbit yang belum dibayar yang dapat diajukan untuk pembatalan.' } as const;
      }

      const [customer] = await tx
        .select({ id: pelanggan.id, nama: pelanggan.nama, wilayahId: pelanggan.wilayahId })
        .from(pelanggan)
        .where(eq(pelanggan.id, invoice.pelangganId))
        .limit(1);
      if (!customer || customer.wilayahId !== session.user.wilayahId) {
        return { error: 'Tagihan tidak ditemukan pada wilayah tugas akun ini.' } as const;
      }

      const existing = await tx
        .select({ payload: permintaanPersetujuan.payload, status: permintaanPersetujuan.status })
        .from(permintaanPersetujuan)
        .where(eq(permintaanPersetujuan.jenis, 'tagihan_batal'));
      const duplicate = existing.some((item) => {
        try {
          const payload = JSON.parse(item.payload) as { tagihanId?: unknown };
          return payload.tagihanId === invoice.id && item.status !== 'ditolak';
        } catch {
          return false;
        }
      });
      if (duplicate) return { error: 'Permohonan pembatalan tagihan ini masih diproses atau sudah disetujui.' } as const;

      const requestId = randomUUID();
      const snapshot = {
        tagihanId: invoice.id,
        nomorTagihan: invoice.nomorTagihan,
        pelangganId: customer.id,
        pelangganNama: customer.nama,
        wilayahId: customer.wilayahId,
        periode: invoice.periode,
        nominal: invoice.nominal.toString(),
        alasan: parsed.data.alasan,
      };
      await tx.insert(permintaanPersetujuan).values({
        id: requestId,
        jenis: 'tagihan_batal',
        payload: JSON.stringify(snapshot),
        diajukanOleh: session.user.id,
      });
      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'TAGIHAN_AJUKAN_PEMBATALAN',
        entitas: 'permintaan_persetujuan',
        entitasId: requestId,
        dataBaru: snapshot,
      });
      return { success: 'Permohonan pembatalan tagihan berhasil diajukan kepada Ketua.' } as const;
    });

    if ('error' in result) return result;
    revalidatePath('/tagihan');
    revalidatePath('/tagihan/' + parsed.data.id);
    revalidatePath('/persetujuan');
    revalidatePath('/dashboard');
    return result;
  } catch {
    return { error: 'Gagal mengajukan pembatalan tagihan.' };
  }
}
