'use server';

import { eq, and, sql, inArray, isNotNull, or } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/db';
import {
  pelanggan,
  tarif,
  tagihan,
  nomorUrut,
  auditLog,
  kreditLedger,
  pembayaran,
  pembayaranAlokasi,
} from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import {
  Permission,
  TagihanStatus,
  PelangganStatus,
  StatusPembayaran,
  TarifStatus,
} from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { allocateCustomerCreditFifo } from '@/server/services/credit-allocation';

const generateTagihanSchema = z.object({
  periode: z.string().regex(/^\d{4}-\d{2}$/),
  jatuhTempo: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/),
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
    jatuhTempo: formData.get('jatuhTempo'),
    wilayahId: formData.get('wilayahId') || null,
    kategoriId: formData.get('kategoriId') || null,
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  const { periode, jatuhTempo, wilayahId, kategoriId } = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const pelangganConditions = [eq(pelanggan.status, PelangganStatus.AKTIF)];
      if (wilayahId) {
        pelangganConditions.push(eq(pelanggan.wilayahId, wilayahId));
      }
      if (kategoriId) {
        pelangganConditions.push(eq(tarif.kategoriId, kategoriId));
      }

      const pelangganWithTarif = await tx
        .select({
          pelangganId: pelanggan.id,
          tarifId: tarif.id,
          nominal: tarif.nominal,
          pelangganKode: pelanggan.nomorPelanggan,
          tarifKode: tarif.kode,
        })
        .from(pelanggan)
        .innerJoin(
          tarif,
          and(
            eq(tarif.status, TarifStatus.DISETUJUI),
            eq(tarif.kategoriId, pelanggan.kategoriId),
            sql`${tarif.berlakuMulai} <= ${new Date(periode + '-01')}`,
            sql`(${tarif.berlakuSampai} IS NULL OR ${tarif.berlakuSampai} >= ${new Date(periode + '-01')})`
          )
        )
        .where(and(...pelangganConditions));

      if (pelangganWithTarif.length === 0) {
        return { created: 0, skipped: 0, message: 'Tidak ada pelanggan yang memenuhi kriteria' };
      }

      const customerIds = [...new Set(pelangganWithTarif.map((item) => item.pelangganId))].sort();
      if (customerIds.length > 0) {
        await tx
          .select({ id: pelanggan.id })
          .from(pelanggan)
          .where(inArray(pelanggan.id, customerIds))
          .orderBy(pelanggan.id)
          .for('update');
      }

      const existingTagihan = await tx
        .select({ pelangganId: tagihan.pelangganId })
        .from(tagihan)
        .where(eq(tagihan.periode, periode));

      const existingPelangganIds = new Set(existingTagihan.map((t) => t.pelangganId));
      const toCreate = pelangganWithTarif.filter((p) => !existingPelangganIds.has(p.pelangganId));

      if (toCreate.length === 0) {
        return {
          created: 0,
          skipped: pelangganWithTarif.length,
          message: 'Semua tagihan sudah ada untuk periode ini',
        };
      }

      const [sequence] = await tx
        .insert(nomorUrut)
        .values({ prefix: 'TGN', periode, lastNumber: toCreate.length })
        .onConflictDoUpdate({
          target: [nomorUrut.prefix, nomorUrut.periode],
          set: { lastNumber: sql`${nomorUrut.lastNumber} + ${toCreate.length}` },
        })
        .returning({ lastNumber: nomorUrut.lastNumber });
      if (!sequence) throw new Error('Nomor tagihan tidak dapat dibuat.');
      const firstNumber = sequence.lastNumber - toCreate.length + 1;
      let lastNumber = firstNumber - 1;

      const tagihanValues = toCreate.map((p) => {
        lastNumber += 1;
        const nomorTagihan = `TGN-${periode.replace('-', '')}-${String(lastNumber).padStart(6, '0')}`;
        return {
          nomorTagihan,
          pelangganId: p.pelangganId,
          tarifId: p.tarifId,
          periode,
          nominal: p.nominal,
          dibayar: 0n,
          status: TagihanStatus.TERBIT,
          jatuhTempo: new Date(`${jatuhTempo}T23:59:59+07:00`),
          diterbitkanPada: new Date(),
        };
      });

      await tx.insert(tagihan).values(tagihanValues);

      for (const customerId of customerIds) {
        const creditEntries = await tx
          .select({
            pembayaranId: kreditLedger.pembayaranId,
            mutasi: kreditLedger.mutasi,
          })
          .from(kreditLedger)
          .innerJoin(pembayaran, eq(kreditLedger.pembayaranId, pembayaran.id))
          .where(
            and(
              eq(kreditLedger.pelangganId, customerId),
              eq(pembayaran.status, StatusPembayaran.AKTIF),
              isNotNull(kreditLedger.pembayaranId)
            )
          )
          .orderBy(kreditLedger.createdAt, kreditLedger.id)
          .for('update');

        const creditByPayment = new Map<string, bigint>();
        for (const entry of creditEntries) {
          if (!entry.pembayaranId) continue;
          creditByPayment.set(
            entry.pembayaranId,
            (creditByPayment.get(entry.pembayaranId) ?? 0n) + entry.mutasi
          );
        }

        if (![...creditByPayment.values()].some((balance) => balance > 0n)) continue;

        const openInvoices = await tx
          .select({
            id: tagihan.id,
            nominal: tagihan.nominal,
            dibayar: tagihan.dibayar,
          })
          .from(tagihan)
          .where(
            and(
              eq(tagihan.pelangganId, customerId),
              or(
                eq(tagihan.status, TagihanStatus.TERBIT),
                eq(tagihan.status, TagihanStatus.SEBAGIAN)
              )
            )
          )
          .orderBy(tagihan.jatuhTempo, tagihan.periode)
          .for('update');

        const creditResult = allocateCustomerCreditFifo(
          openInvoices.map((invoice) => ({
            tagihanId: invoice.id,
            nominal: invoice.nominal,
            dibayar: invoice.dibayar,
          })),
          [...creditByPayment.entries()].map(([pembayaranId, saldo]) => ({
            pembayaranId,
            saldo,
          }))
        );

        if (creditResult.allocations.length > 0) {
          await tx.insert(pembayaranAlokasi).values(creditResult.allocations);
          await tx.insert(kreditLedger).values(
            creditResult.allocations.map((allocation) => ({
              pelangganId: customerId,
              pembayaranId: allocation.pembayaranId,
              tipe: 'pemakaian' as const,
              mutasi: -allocation.nominal,
              idempotencyKey: `kredit-pakai:${allocation.pembayaranId}:${allocation.tagihanId}`,
              catatan: `Kredit otomatis FIFO untuk tagihan ${allocation.tagihanId}.`,
            }))
          );

          const invoiceById = new Map(openInvoices.map((invoice) => [invoice.id, invoice]));
          for (const balance of creditResult.invoiceBalances) {
            const invoice = invoiceById.get(balance.tagihanId);
            if (!invoice) throw new Error('Tagihan kredit tidak ditemukan.');
            await tx
              .update(tagihan)
              .set({
                dibayar: balance.dibayar,
                status:
                  balance.dibayar >= invoice.nominal ? TagihanStatus.LUNAS : TagihanStatus.SEBAGIAN,
                updatedAt: new Date(),
              })
              .where(eq(tagihan.id, balance.tagihanId));
          }
        }
      }

      await tx.insert(auditLog).values({
        userId: session.user.id,
        action: 'TAGIHAN_GENERATE',
        entity: 'tagihan',
        entityId: `bulk-${periode}`,
        oldData: null,
        newData: JSON.stringify({
          periode,
          jatuhTempo,
          wilayahId,
          kategoriId,
          created: toCreate.length,
          skipped: pelangganWithTarif.length - toCreate.length,
        }),
      });

      return {
        created: toCreate.length,
        skipped: pelangganWithTarif.length - toCreate.length,
        message: `Berhasil generate ${toCreate.length} tagihan, ${pelangganWithTarif.length - toCreate.length} dilewati (sudah ada)`,
      };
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
