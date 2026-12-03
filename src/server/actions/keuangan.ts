'use server';

import { randomUUID } from 'node:crypto';

import { and, eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/db';
import { bukuKas, kasTransaksi, pengeluaranKeuangan, setoran } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { BukuKasStatus, Permission, SetoranStatus, UserRole } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { withAudit } from '@/server/services/audit';

const schema = z.object({
  bukuKasId: z.string().uuid(),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  jenis: z.enum(['operasional', 'gaji', 'lainnya']),
  kategori: z.string().trim().min(2).max(100),
  penerima: z.string().trim().max(255).optional(),
  nominal: z
    .string()
    .regex(/^[1-9]\d{0,14}$/, 'Nominal harus berupa bilangan bulat positif maksimal 15 digit.'),
  nomorBukti: z.string().trim().max(100).optional(),
  keterangan: z.string().trim().min(3).max(500),
});

export type KeuanganActionState = {
  error?: string;
  success?: boolean;
};

export async function createKeuanganExpenseAction(
  _previousState: KeuanganActionState,
  formData: FormData
): Promise<KeuanganActionState> {
  const session = await getServerSession();
  if (
    !session?.user ||
    session.user.role !== UserRole.BENDAHARA ||
    !userHasPermission(session.user, Permission.KEUANGAN_TULIS)
  ) {
    return { error: 'Akses modul Keuangan hanya tersedia untuk Bendahara.' };
  }

  const parsed = schema.safeParse({
    bukuKasId: formData.get('bukuKasId'),
    tanggal: formData.get('tanggal'),
    jenis: formData.get('jenis'),
    kategori: formData.get('kategori'),
    penerima: formData.get('penerima') || undefined,
    nominal: formData.get('nominal'),
    nomorBukti: formData.get('nomorBukti') || undefined,
    keterangan: formData.get('keterangan'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Data pengeluaran tidak valid.' };
  }

  const data = parsed.data;
  const [year, month, day] = data.tanggal.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.toISOString().slice(0, 10) !== data.tanggal) {
    return { error: 'Tanggal transaksi tidak valid.' };
  }
  const periode = data.tanggal.slice(0, 7);
  const penerima = data.penerima?.trim() || null;
  if (data.jenis === 'gaji' && !penerima) {
    return { error: 'Nama penerima wajib diisi untuk pembayaran gaji.' };
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [book] = await tx
        .select()
        .from(bukuKas)
        .where(eq(bukuKas.id, data.bukuKasId))
        .for('update')
        .limit(1);

      if (!book) return { error: 'Buku kas untuk periode ini tidak ditemukan.' } as const;
      if (book.periode !== periode) {
        return {
          error: 'Tanggal transaksi harus berada pada periode buku kas yang dipilih.',
        } as const;
      }
      if (book.status !== BukuKasStatus.DRAFT && book.status !== BukuKasStatus.DIBUKA_KEMBALI) {
        return {
          error: 'Buku kas sudah ditutup. Buka kembali periode sebelum mencatat transaksi.',
        } as const;
      }

      const deposits = await tx
        .select({ totalDisetor: setoran.totalDisetor })
        .from(setoran)
        .where(
          and(
            eq(setoran.periode, periode),
            inArray(setoran.status, [SetoranStatus.DIVERIFIKASI, SetoranStatus.SELISIH])
          )
        );
      const existingTransactions = await tx
        .select({ jenis: kasTransaksi.jenis, nominal: kasTransaksi.nominal })
        .from(kasTransaksi)
        .where(eq(kasTransaksi.bukuKasId, book.id));

      let saldoTersedia = book.saldoAwal;
      for (const deposit of deposits) saldoTersedia += deposit.totalDisetor ?? 0n;
      for (const transaction of existingTransactions) {
        if (transaction.jenis === 'PEMASUKAN') saldoTersedia += transaction.nominal;
        if (transaction.jenis === 'PENGELUARAN') saldoTersedia -= transaction.nominal;
      }
      const nominal = BigInt(data.nominal);
      if (nominal > saldoTersedia) {
        return { error: 'Saldo kas tidak mencukupi untuk pengeluaran ini.' } as const;
      }

      const expenseId = randomUUID();
      const [cashTransaction] = await tx
        .insert(kasTransaksi)
        .values({
          bukuKasId: book.id,
          jenis: 'PENGELUARAN',
          nominal,
          keterangan: data.kategori + ': ' + data.keterangan,
          referensiId: expenseId,
          referensiTipe: 'pengeluaran_keuangan',
          dicatatOleh: session.user.id,
        })
        .returning({ id: kasTransaksi.id });

      await tx.insert(pengeluaranKeuangan).values({
        id: expenseId,
        bukuKasId: book.id,
        kasTransaksiId: cashTransaction.id,
        jenis: data.jenis,
        kategori: data.kategori,
        tanggal: date,
        periode,
        penerima,
        nominal,
        nomorBukti: data.nomorBukti || null,
        keterangan: data.keterangan,
        dicatatOleh: session.user.id,
      });

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'KEUANGAN_PENGELUARAN_CREATE',
        entitas: 'pengeluaran_keuangan',
        entitasId: expenseId,
        dataBaru: {
          bukuKasId: book.id,
          periode,
          jenis: data.jenis,
          kategori: data.kategori,
          tanggal: data.tanggal,
          penerima,
          nominal: nominal.toString(),
          nomorBukti: data.nomorBukti || null,
          kasTransaksiId: cashTransaction.id,
        },
      });

      return { success: true } as const;
    });

    if ('error' in result) return result;
    revalidatePath('/keuangan');
    revalidatePath('/kas');
    revalidatePath('/kas/' + data.bukuKasId);
    return { success: true };
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    if (code === '23505') {
      return { error: 'Pembayaran gaji untuk penerima tersebut pada periode ini sudah tercatat.' };
    }
    return { error: 'Pengeluaran gagal disimpan. Periksa buku kas dan coba kembali.' };
  }
}
