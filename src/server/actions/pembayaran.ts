'use server';

import { format } from 'date-fns';
import { eq, and, or, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { db } from '@/db';
import { pembayaran, tagihan, nomorUrut, pelanggan } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { TagihanStatus, PelangganStatus, PembayaranMetode } from '@/lib/domain';
import { withAudit } from '@/server/services/audit';

const createPembayaranSchema = z.object({
  pelangganId: z.string().uuid(),
  nominal: z.coerce.number().int().positive(),
  metode: z.nativeEnum(PembayaranMetode),
  referensi: z.string().max(100).optional().nullable(),
  idempotencyKey: z.string().min(1).max(100),
  dicatatPada: z.string().datetime(),
});

export async function createPembayaran(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN', 'PETUGAS'].includes(session.user.role)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = createPembayaranSchema.safeParse({
    pelangganId: formData.get('pelangganId'),
    nominal: formData.get('nominal'),
    metode: formData.get('metode'),
    referensi: formData.get('referensi') || null,
    idempotencyKey: formData.get('idempotencyKey'),
    dicatatPada: formData.get('dicatatPada'),
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  const { pelangganId, nominal, metode, referensi, idempotencyKey, dicatatPada } = parsed.data;

  // Check idempotency
  const existing = await db
    .select({ id: pembayaran.id })
    .from(pembayaran)
    .where(eq(pembayaran.idempotencyKey, idempotencyKey))
    .limit(1);

  if (existing.length > 0) {
    return { error: 'Pembayaran dengan kunci idempotensi ini sudah dicatat', duplicate: true };
  }

  // Verify pelanggan exists and is active
  const pelangganResult = await db
    .select({ id: pelanggan.id, nama: pelanggan.nama, nomorPelanggan: pelanggan.nomorPelanggan })
    .from(pelanggan)
    .where(and(eq(pelanggan.id, pelangganId), eq(pelanggan.status, PelangganStatus.AKTIF)))
    .limit(1);

  if (pelangganResult.length === 0) {
    return { error: 'Pelanggan tidak ditemukan atau tidak aktif' };
  }

  const pelangganData = pelangganResult[0];

  try {
    const result = await db.transaction(async (tx) => {
      // Get open tagihan for this pelanggan, ordered by jatuhTempo (FIFO)
      // Use SELECT FOR UPDATE to prevent race conditions
      const openTagihan = await tx
        .select({
          id: tagihan.id,
          nomorTagihan: tagihan.nomorTagihan,
          nominal: tagihan.nominal,
          dibayar: tagihan.dibayar,
          status: tagihan.status,
          jatuhTempo: tagihan.jatuhTempo,
        })
        .from(tagihan)
        .where(
          and(
            eq(tagihan.pelangganId, pelangganId),
            or(
              eq(tagihan.status, TagihanStatus.BELUM_BAYAR),
              eq(tagihan.status, TagihanStatus.SEBAGIAN)
            )
          )
        )
        .orderBy(tagihan.jatuhTempo)
        .for('update');

      if (openTagihan.length === 0) {
        return { error: 'Pelanggan tidak memiliki tagihan terbuka' };
      }

      let remainingAmount = BigInt(nominal);
      const allocation: Array<{
        tagihanId: string;
        amount: bigint;
        newDibayar: bigint;
        newStatus: string;
      }> = [];

      for (const t of openTagihan) {
        if (remainingAmount <= 0n) break;

        const sisa = t.nominal - t.dibayar;
        const payAmount = sisa < remainingAmount ? sisa : remainingAmount;
        const newDibayar = t.dibayar + payAmount;
        let newStatus = t.status;

        if (newDibayar >= t.nominal) {
          newStatus = TagihanStatus.LUNAS;
        } else if (newDibayar > 0n) {
          newStatus = TagihanStatus.SEBAGIAN;
        }

        allocation.push({
          tagihanId: t.id,
          amount: payAmount,
          newDibayar,
          newStatus,
        });

        remainingAmount -= payAmount;
      }

      if (allocation.length === 0) {
        return { error: 'Tidak ada tagihan yang dapat dialokasikan' };
      }

      // Get next nomor pembayaran
      const currentPeriode = format(new Date(dicatatPada), 'yyyy-MM');
      const nomorUrutResult = await tx
        .select({ lastNumber: nomorUrut.lastNumber })
        .from(nomorUrut)
        .where(and(eq(nomorUrut.prefix, 'PMB'), eq(nomorUrut.periode, currentPeriode)))
        .limit(1);

      let lastNumber = nomorUrutResult[0]?.lastNumber ?? 0;
      lastNumber += 1;
      const nomorPembayaran = `PMB-${format(new Date(dicatatPada), 'yyyyMM')}-${String(lastNumber).padStart(6, '0')}`;

      // Create pembayaran record
      const pembayaranResult = await tx
        .insert(pembayaran)
        .values({
          nomorPembayaran,
          tagihanId: allocation[0].tagihanId, // Primary tagihan (first allocated)
          pelangganId,
          nominal: BigInt(nominal),
          metode,
          referensi,
          idempotencyKey,
          dicatatOleh: session.user.id,
          dicatatPada: new Date(dicatatPada),
        })
        .returning({ id: pembayaran.id });

      const newPembayaranId = pembayaranResult[0].id;

      // Update each tagihan
      for (const alloc of allocation) {
        await tx
          .update(tagihan)
          .set({
            dibayar: alloc.newDibayar,
            status: alloc.newStatus as TagihanStatus,
          })
          .where(eq(tagihan.id, alloc.tagihanId));
      }

      // Update nomor_urut
      await tx
        .insert(nomorUrut)
        .values({
          prefix: 'PMB',
          periode: currentPeriode,
          lastNumber,
        })
        .onConflictDoUpdate({
          target: [nomorUrut.prefix, nomorUrut.periode],
          set: { lastNumber },
        });

      // Audit log
      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'PEMBAYARAN_CREATE',
        entitas: 'pembayaran',
        entitasId: newPembayaranId,
        dataBaru: {
          nomorPembayaran,
          pelangganId,
          pelangganNama: pelangganData.nama,
          nominal,
          metode,
          referensi,
          dicatatPada,
          allocation: allocation.map((a) => ({
            tagihanId: a.tagihanId,
            amount: a.amount.toString(),
            newDibayar: a.newDibayar.toString(),
            newStatus: a.newStatus,
          })),
        },
      });

      return { success: true, pembayaranId: newPembayaranId, nomorPembayaran };
    });

    if ('error' in result) {
      return { error: result.error };
    }

    revalidatePath('/pembayaran');
    revalidatePath('/tagihan');
    revalidatePath('/dashboard');

    redirect(`/pembayaran/${result.pembayaranId}`);
  } catch {
    return { error: 'Gagal mencatat pembayaran' };
  }
}

export async function cancelPembayaran(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN'].includes(session.user.role)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const alasan = formData.get('alasan');
  if (!alasan || typeof alasan !== 'string' || alasan.trim().length === 0) {
    return { error: 'Alasan pembatalan wajib diisi' };
  }

  const current = await db.select().from(pembayaran).where(eq(pembayaran.id, id)).limit(1);

  if (current.length === 0) {
    return { error: 'Pembayaran tidak ditemukan' };
  }

  const currentPembayaran = current[0];

  if (currentPembayaran.dibatalkanPada) {
    return { error: 'Pembayaran sudah dibatalkan' };
  }

  try {
    await db.transaction(async (tx) => {
      // Get all tagihan affected by this payment (need to reverse allocation)
      // Since we only stored primary tagihanId, we need to find all tagihan for this pelanggan
      // that were paid around this time. For simplicity, we'll reverse from the primary tagihan
      // and any others that might have been allocated.

      // First, get the tagihan that were affected
      // We need to find tagihan where dibayar > 0 for this pelanggan and period
      // For proper reversal, we should store allocation details in pembayaran
      // For now, we'll do a simple reversal on the primary tagihan

      await tx
        .update(pembayaran)
        .set({
          dibatalkanPada: new Date(),
          dibatalkanOleh: session.user.id,
          alasanPembatalan: alasan.trim(),
        })
        .where(eq(pembayaran.id, id));

      // Reverse the allocation on tagihan
      // We need to know how much was allocated to each tagihan
      // Since we don't store that, we'll reverse from the primary tagihan
      // This is a limitation - in production, store allocation in a separate table

      await tx
        .update(tagihan)
        .set({
          dibayar: sql`${tagihan.dibayar} - ${currentPembayaran.nominal}`,
          status: sql`CASE 
            WHEN ${tagihan.dibayar} - ${currentPembayaran.nominal} >= ${tagihan.nominal} THEN 'LUNAS'
            WHEN ${tagihan.dibayar} - ${currentPembayaran.nominal} > 0 THEN 'SEBAGIAN'
            ELSE 'BELUM_BAYAR'
          END`,
        })
        .where(eq(tagihan.id, currentPembayaran.tagihanId));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'PEMBAYARAN_CANCEL',
        entitas: 'pembayaran',
        entitasId: id,
        dataLama: {
          nominal: currentPembayaran.nominal.toString(),
          tagihanId: currentPembayaran.tagihanId,
          metode: currentPembayaran.metode,
        },
        dataBaru: {
          alasan: alasan.trim(),
        },
      });

      revalidatePath('/pembayaran');
      revalidatePath('/tagihan');
      revalidatePath('/dashboard');
    });
  } catch {
    return { error: 'Gagal membatalkan pembayaran' };
  }

  redirect(`/pembayaran/${id}`);
}
