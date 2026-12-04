'use server';

import { and, eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { db } from '@/db';
import { bukuKas, kasTransaksi, permintaanPersetujuan, setoran } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { BukuKasStatus, PermintaanPersetujuanStatus, Permission, SetoranStatus } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { withAudit } from '@/server/services/audit';

const createBukuKasSchema = z.object({
  periode: z.string().regex(/^\d{4}-\d{2}$/),
  saldoAwal: z
    .string()
    .regex(/^\d{1,15}$/, 'Saldo awal harus berupa angka bulat maksimal 15 digit'),
  catatan: z.string().max(500).optional().nullable(),
});

const kasTransaksiSchema = z
  .object({
    jenis: z.literal('PEMASUKAN'),
    nominal: z
      .string()
      .regex(/^[1-9]\d{0,14}$/, 'Nominal harus berupa angka bulat positif maksimal 15 digit'),
    keterangan: z.string().trim().min(1).max(500),
    referensiId: z.string().uuid().nullable(),
    referensiTipe: z.string().trim().min(1).max(50).nullable(),
  })
  .refine(
    (value) => Boolean(value.referensiId) === Boolean(value.referensiTipe),
    'Referensi transaksi harus diisi berpasangan'
  );

export async function createBukuKas(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.KAS_TULIS)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const periode = formData.get('periode');
  const saldoAwal = formData.get('saldoAwal');
  const catatan = formData.get('catatan')?.toString() || null;

  const parsed = createBukuKasSchema.safeParse({ periode, saldoAwal, catatan });
  if (!parsed.success) {
    return { error: 'Data tidak valid' };
  }

  const {
    periode: validatedPeriode,
    saldoAwal: validatedSaldoAwal,
    catatan: validatedCatatan,
  } = parsed.data;

  let bukuKasId: string;
  try {
    const existing = await db
      .select({ id: bukuKas.id })
      .from(bukuKas)
      .where(eq(bukuKas.periode, validatedPeriode))
      .limit(1);
    if (existing.length > 0) {
      return { error: 'Periode buku kas sudah ada' };
    }

    bukuKasId = await db.transaction(async (tx) => {
      const [newBukuKas] = await tx
        .insert(bukuKas)
        .values({
          periode: validatedPeriode,
          saldoAwal: BigInt(validatedSaldoAwal),
          totalPemasukan: 0n,
          totalPengeluaran: 0n,
          saldoAkhir: BigInt(validatedSaldoAwal),
          status: BukuKasStatus.DRAFT,
          catatan: validatedCatatan,
        })
        .returning({ id: bukuKas.id });

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'BUKU_KAS_CREATE',
        entitas: 'buku_kas',
        entitasId: newBukuKas.id,
        dataBaru: {
          periode: validatedPeriode,
          saldoAwal: validatedSaldoAwal.toString(),
          status: BukuKasStatus.DRAFT,
        },
      });

      return newBukuKas.id;
    });
  } catch {
    return { error: 'Gagal membuat buku kas' };
  }
  revalidatePath('/kas');
  redirect(`/kas/${bukuKasId}`);
}

export async function closeBukuKas(id: string, _formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PERIODE_TUTUP)) {
    return { error: 'Tidak berhak mengakses' };
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(bukuKas)
        .where(eq(bukuKas.id, id))
        .for('update')
        .limit(1);

      if (!current) return { error: 'Buku kas tidak ditemukan' };
      if (
        current.status !== BukuKasStatus.DRAFT &&
        current.status !== BukuKasStatus.DIBUKA_KEMBALI
      ) {
        return { error: 'Buku kas harus dalam status draft atau dibuka kembali untuk ditutup' };
      }

      const [pendingDeposit] = await tx
        .select({ id: setoran.id })
        .from(setoran)
        .where(
          and(eq(setoran.periode, current.periode), eq(setoran.status, SetoranStatus.DIAJUKAN))
        )
        .limit(1);
      if (pendingDeposit) {
        return { error: 'Masih ada setoran yang menunggu verifikasi pada periode ini.' };
      }

      const verifiedDeposits = await tx
        .select({
          id: setoran.id,
          nomorSetoran: setoran.nomorSetoran,
          status: setoran.status,
          totalNominal: setoran.totalNominal,
          totalDisetor: setoran.totalDisetor,
          alasanSelisih: setoran.alasanSelisih,
        })
        .from(setoran)
        .where(
          and(
            eq(setoran.periode, current.periode),
            inArray(setoran.status, [SetoranStatus.DIVERIFIKASI, SetoranStatus.SELISIH])
          )
        )
        .orderBy(setoran.nomorSetoran);

      const manualTransactions = await tx
        .select({ nominal: kasTransaksi.nominal, jenis: kasTransaksi.jenis })
        .from(kasTransaksi)
        .where(eq(kasTransaksi.bukuKasId, id));

      const totalSetoran = verifiedDeposits.reduce(
        (sum, deposit) => sum + (deposit.totalDisetor ?? 0n),
        0n
      );
      const setoranSelisih = verifiedDeposits
        .filter((deposit) => deposit.status === SetoranStatus.SELISIH)
        .map((deposit) => ({
          id: deposit.id,
          nomorSetoran: deposit.nomorSetoran,
          totalNominal: deposit.totalNominal.toString(),
          totalDisetor: (deposit.totalDisetor ?? 0n).toString(),
          selisih: ((deposit.totalDisetor ?? 0n) - deposit.totalNominal).toString(),
          alasan: deposit.alasanSelisih,
        }));
      let totalPemasukan = totalSetoran;
      let totalPengeluaran = 0n;

      for (const transaction of manualTransactions) {
        if (transaction.jenis === 'PEMASUKAN') totalPemasukan += transaction.nominal;
        if (transaction.jenis === 'PENGELUARAN') totalPengeluaran += transaction.nominal;
      }

      const saldoAkhir = current.saldoAwal + totalPemasukan - totalPengeluaran;
      const now = new Date();
      await tx
        .update(bukuKas)
        .set({
          status: BukuKasStatus.DITUTUP,
          totalPemasukan,
          totalPengeluaran,
          saldoAkhir,
          ditutupOleh: session.user.id,
          ditutupPada: now,
          updatedAt: now,
        })
        .where(eq(bukuKas.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'BUKU_KAS_CLOSE',
        entitas: 'buku_kas',
        entitasId: id,
        dataLama: {
          status: current.status,
          totalPemasukan: current.totalPemasukan.toString(),
          totalPengeluaran: current.totalPengeluaran.toString(),
          saldoAkhir: current.saldoAkhir.toString(),
        },
        dataBaru: {
          status: BukuKasStatus.DITUTUP,
          totalPemasukan: totalPemasukan.toString(),
          totalPengeluaran: totalPengeluaran.toString(),
          saldoAkhir: saldoAkhir.toString(),
          setoranSelisih,
        },
      });

      return { success: true as const };
    });

    if ('error' in result) return result;
    revalidatePath('/kas');
    revalidatePath(`/kas/${id}`);
    return result;
  } catch {
    return { error: 'Gagal menutup buku kas' };
  }
}

export async function reopenBukuKas(id: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PERIODE_BUKA)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const alasan = formData.get('alasan');
  if (typeof alasan !== 'string' || alasan.trim().length < 5 || alasan.trim().length > 1000) {
    return { error: 'Alasan pembukaan kembali wajib diisi (5–1.000 karakter).' };
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [current] = await tx
        .select({ status: bukuKas.status })
        .from(bukuKas)
        .where(eq(bukuKas.id, id))
        .for('update')
        .limit(1);
      if (!current) return { error: 'Buku kas tidak ditemukan' };
      if (current.status !== BukuKasStatus.DITUTUP) {
        return { error: 'Buku kas tidak dalam status ditutup' };
      }

      const approvedReports = await tx
        .select({ payload: permintaanPersetujuan.payload })
        .from(permintaanPersetujuan)
        .where(
          and(
            eq(permintaanPersetujuan.jenis, 'laporan_keuangan_bulanan'),
            eq(permintaanPersetujuan.status, PermintaanPersetujuanStatus.DISETUJUI)
          )
        );
      const alreadyCertified = approvedReports.some((request) => {
        try {
          const payload = JSON.parse(request.payload) as { bukuKasId?: unknown };
          return payload.bukuKasId === id;
        } catch {
          return false;
        }
      });
      if (alreadyCertified) {
        return { error: 'Laporan periode ini sudah disahkan Ketua. Pembukaan kembali memerlukan proses koreksi laporan resmi.' };
      }

      await tx
        .update(bukuKas)
        .set({
          status: BukuKasStatus.DIBUKA_KEMBALI,
          dibukaOleh: session.user.id,
          dibukaPada: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(bukuKas.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'BUKU_KAS_REOPEN',
        entitas: 'buku_kas',
        entitasId: id,
        dataLama: { status: current.status },
        dataBaru: { status: BukuKasStatus.DIBUKA_KEMBALI, alasan: alasan.trim() },
      });
      return { success: true as const };
    });

    if ('error' in result) return result;
    revalidatePath('/kas');
    revalidatePath(`/kas/${id}`);
    return result;
  } catch {
    return { error: 'Gagal membuka kembali buku kas' };
  }
}

export async function addKasTransaksi(bukuKasId: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.KAS_TULIS)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = kasTransaksiSchema.safeParse({
    jenis: formData.get('jenis'),
    nominal: formData.get('nominal'),
    keterangan: formData.get('keterangan'),
    referensiId: formData.get('referensiId')?.toString() || null,
    referensiTipe: formData.get('referensiTipe')?.toString().trim() || null,
  });
  if (!parsed.success) {
    return { error: 'Data transaksi tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  const { jenis, nominal, keterangan, referensiId, referensiTipe } = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [current] = await tx
        .select({ status: bukuKas.status })
        .from(bukuKas)
        .where(eq(bukuKas.id, bukuKasId))
        .for('update')
        .limit(1);
      if (!current) return { error: 'Buku kas tidak ditemukan' };
      if (
        current.status !== BukuKasStatus.DRAFT &&
        current.status !== BukuKasStatus.DIBUKA_KEMBALI
      ) {
        return {
          error: 'Buku kas harus berstatus draft atau dibuka kembali untuk menambah transaksi',
        };
      }

      await tx.insert(kasTransaksi).values({
        bukuKasId,
        jenis: jenis.toString(),
        nominal: BigInt(nominal),
        keterangan,
        referensiId,
        referensiTipe,
        dicatatOleh: session.user.id,
      });

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'KAS_TRANSAKSI_CREATE',
        entitas: 'kas_transaksi',
        entitasId: bukuKasId,
        dataBaru: {
          jenis,
          nominal,
          keterangan,
        },
      });
      return { success: true as const };
    });

    if ('error' in result) return result;
    revalidatePath('/kas');
    revalidatePath(`/kas/${bukuKasId}`);

    return result;
  } catch {
    return { error: 'Gagal menambah transaksi' };
  }
}
