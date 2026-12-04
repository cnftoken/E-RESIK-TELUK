'use server';

import { randomUUID } from 'node:crypto';

import { and, eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { db } from '@/db';
import { bukuKas, kasTransaksi, pengeluaranKeuangan, pelanggan, permintaanPersetujuan, setoran, tagihan } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import {
  BATAS_PERSETUJUAN_PENGELUARAN,
  BukuKasStatus,
  PermintaanPersetujuanStatus,
  Permission,
  SetoranStatus,
  TagihanStatus,
  UserRole,
} from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { withAudit } from '@/server/services/audit';
import { cancelTagihan } from '@/server/services/tagihan';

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
  pendingApproval?: boolean;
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
      if (nominal >= BATAS_PERSETUJUAN_PENGELUARAN) {
        const requestId = randomUUID();
        await tx.insert(permintaanPersetujuan).values({
          id: requestId,
          jenis: 'pengeluaran_keuangan',
          payload: JSON.stringify({
            bukuKasId: book.id,
            tanggal: data.tanggal,
            jenis: data.jenis,
            kategori: data.kategori,
            penerima,
            nominal: nominal.toString(),
            nomorBukti: data.nomorBukti || null,
            keterangan: data.keterangan,
            periode,
          }),
          diajukanOleh: session.user.id,
        });
        await withAudit(tx, {
          userId: session.user.id,
          aksi: 'KEUANGAN_PENGELUARAN_AJUKAN_PERSETUJUAN',
          entitas: 'permintaan_persetujuan',
          entitasId: requestId,
          dataBaru: { jenis: 'pengeluaran_keuangan', periode, nominal: nominal.toString() },
        });
        return { pendingApproval: true } as const;
      }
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
    revalidatePath('/persetujuan');
    revalidatePath('/laporan');
    revalidatePath('/dashboard');
    revalidatePath('/kas');
    revalidatePath('/kas/' + data.bukuKasId);
    return { success: true, pendingApproval: 'pendingApproval' in result && result.pendingApproval };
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



const monthlyReportPayloadSchema = z.object({
  version: z.literal(1),
  periode: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  bukuKasId: z.string().uuid(),
  saldoAwal: z.string().regex(/^\d+$/),
  totalPemasukan: z.string().regex(/^\d+$/),
  totalPengeluaran: z.string().regex(/^\d+$/),
  saldoAkhir: z.string().regex(/^\d+$/),
  expenseCount: z.number().int().nonnegative(),
  submittedAt: z.string().datetime(),
  closedAt: z.string().datetime(),
});

export type MonthlyReportActionState = { error?: string; success?: boolean };

export async function submitMonthlyFinanceReportAction(
  _previousState: MonthlyReportActionState,
  formData: FormData
): Promise<MonthlyReportActionState> {
  const session = await getServerSession();
  if (
    !session?.user ||
    session.user.role !== UserRole.BENDAHARA ||
    !userHasPermission(session.user, Permission.LAPORAN_AJUKAN_PENGESAHAN)
  ) {
    return { error: 'Hanya Bendahara yang dapat mengajukan pengesahan laporan.' };
  }

  const periode = formData.get('periode')?.toString() ?? '';
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periode)) {
    return { error: 'Periode laporan tidak valid.' };
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [book] = await tx
        .select()
        .from(bukuKas)
        .where(eq(bukuKas.periode, periode))
        .for('update')
        .limit(1);
      if (!book) return { error: 'Buku kas untuk periode ini belum tersedia.' } as const;
      if (book.status !== BukuKasStatus.DITUTUP || !book.ditutupPada) {
        return { error: 'Buku kas harus ditutup sebelum laporan diajukan untuk pengesahan.' } as const;
      }

      const priorRequests = await tx
        .select({ payload: permintaanPersetujuan.payload, status: permintaanPersetujuan.status, diputuskanPada: permintaanPersetujuan.diputuskanPada })
        .from(permintaanPersetujuan)
        .where(eq(permintaanPersetujuan.jenis, 'laporan_keuangan_bulanan'));
      const hasActiveReport = priorRequests.some((request) => {
        try {
          const payload = JSON.parse(request.payload) as { periode?: unknown };
          return payload.periode === periode && request.status !== PermintaanPersetujuanStatus.DITOLAK;
        } catch {
          return false;
        }
      });
      if (hasActiveReport) {
        return { error: 'Laporan periode ini sudah pernah diajukan atau disahkan.' } as const;
      }
      const needsReclose = priorRequests.some((request) => {
        try {
          const payload = JSON.parse(request.payload) as { periode?: unknown };
          return payload.periode === periode && request.status === PermintaanPersetujuanStatus.DITOLAK &&
            (!request.diputuskanPada || !book.ditutupPada || book.ditutupPada <= request.diputuskanPada);
        } catch {
          return false;
        }
      });
      if (needsReclose) {
        return { error: 'Buku kas harus dibuka kembali, dikoreksi, lalu ditutup ulang sebelum laporan diajukan kembali.' } as const;
      }

      const expenses = await tx
        .select({ id: pengeluaranKeuangan.id })
        .from(pengeluaranKeuangan)
        .where(eq(pengeluaranKeuangan.bukuKasId, book.id));
      if (book.saldoAwal + book.totalPemasukan - book.totalPengeluaran !== book.saldoAkhir) {
        return { error: 'Saldo akhir buku kas tidak konsisten. Periksa buku kas sebelum mengajukan laporan.' } as const;
      }

      const requestId = randomUUID();
      const snapshot = {
        version: 1,
        periode,
        bukuKasId: book.id,
        saldoAwal: book.saldoAwal.toString(),
        totalPemasukan: book.totalPemasukan.toString(),
        totalPengeluaran: book.totalPengeluaran.toString(),
        saldoAkhir: book.saldoAkhir.toString(),
        expenseCount: expenses.length,
        submittedAt: new Date().toISOString(),
        closedAt: book.ditutupPada.toISOString(),
      };
      await tx.insert(permintaanPersetujuan).values({
        id: requestId,
        jenis: 'laporan_keuangan_bulanan',
        payload: JSON.stringify(snapshot),
        diajukanOleh: session.user.id,
      });
      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'LAPORAN_KEUANGAN_AJUKAN_PENGESAHAN',
        entitas: 'permintaan_persetujuan',
        entitasId: requestId,
        dataBaru: snapshot,
      });
      return { success: true as const };
    });

    if ('error' in result) return result;
    revalidatePath('/laporan');
    revalidatePath('/persetujuan');
    revalidatePath('/dashboard');
    return result;
  } catch {
    return { error: 'Pengajuan pengesahan laporan gagal disimpan.' };
  }
}

const decisionSchema = z.object({
  keputusan: z.enum(['setujui', 'tolak']),
  alasan: z.string().trim().max(1000).optional(),
});

const expenseApprovalPayloadSchema = z.object({
  bukuKasId: z.string().uuid(),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  jenis: z.enum(['operasional', 'gaji', 'lainnya']),
  kategori: z.string().min(2).max(100),
  penerima: z.string().nullable(),
  nominal: z.string().regex(/^[1-9]\d{0,14}$/),
  nomorBukti: z.string().nullable(),
  keterangan: z.string().min(3).max(500),
  periode: z.string().regex(/^\d{4}-\d{2}$/),
});

export type ExpenseApprovalActionState = { error?: string; success?: boolean };

export async function decideExpenseApprovalAction(
  requestId: string,
  _previousState: ExpenseApprovalActionState,
  formData: FormData
): Promise<ExpenseApprovalActionState> {
  const session = await getServerSession();
  if (
    !session?.user ||
    session.user.role !== UserRole.KETUA ||
    !userHasPermission(session.user, Permission.PERSETUJUAN_BACA)
  ) {
    return { error: 'Hanya Ketua yang berwenang memutus pengajuan.' };
  }

  const parsedDecision = decisionSchema.safeParse({
    keputusan: formData.get('keputusan'),
    alasan: formData.get('alasan')?.toString() ?? '',
  });
  if (!parsedDecision.success) return { error: 'Keputusan tidak valid.' };
  const { keputusan, alasan } = parsedDecision.data;
  if (keputusan === 'tolak' && (!alasan || alasan.length < 5)) {
    return { error: 'Alasan penolakan wajib diisi minimal 5 karakter.' };
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [request] = await tx
        .select()
        .from(permintaanPersetujuan)
        .where(eq(permintaanPersetujuan.id, requestId))
        .for('update')
        .limit(1);
      if (!request || !['pengeluaran_keuangan', 'laporan_keuangan_bulanan', 'tagihan_batal'].includes(request.jenis)) {
        return { error: 'Pengajuan tidak ditemukan.' } as const;
      }
      const isMonthlyReport = request.jenis === 'laporan_keuangan_bulanan';
      const isTagihanCancellation = request.jenis === 'tagihan_batal';
      if (
        isMonthlyReport
          ? !userHasPermission(session.user, Permission.LAPORAN_PENGESAHKAN)
          : isTagihanCancellation
            ? !userHasPermission(session.user, Permission.TAGIHAN_SETUJUI_BATAL)
            : !userHasPermission(session.user, Permission.PENGELUARAN_SETUJUI)
      ) {
        return { error: 'Akun tidak memiliki kewenangan untuk memutus jenis pengajuan ini.' } as const;
      }
      if (request.status !== PermintaanPersetujuanStatus.MENUNGGU) {
        return { error: 'Pengajuan ini sudah diputuskan.' } as const;
      }
      if (request.diajukanOleh === session.user.id) {
        return { error: 'Pengaju tidak dapat menyetujui atau menolak pengajuannya sendiri.' } as const;
      }

      if (keputusan === 'tolak') {
        await tx
          .update(permintaanPersetujuan)
          .set({
            status: PermintaanPersetujuanStatus.DITOLAK,
            diputuskanOleh: session.user.id,
            diputuskanPada: new Date(),
            alasan: alasan!.trim(),
            updatedAt: new Date(),
          })
          .where(eq(permintaanPersetujuan.id, request.id));
        await withAudit(tx, {
          userId: session.user.id,
          aksi: isMonthlyReport ? 'LAPORAN_KEUANGAN_TOLAK_PENGESAHAN' : isTagihanCancellation ? 'TAGIHAN_TOLAK_PEMBATALAN' : 'KEUANGAN_PENGELUARAN_TOLAK',
          entitas: 'permintaan_persetujuan',
          entitasId: request.id,
          dataLama: { status: request.status },
          dataBaru: { status: PermintaanPersetujuanStatus.DITOLAK, alasan: alasan!.trim() },
        });
        return { success: true as const, keputusan };
      }

      if (isTagihanCancellation) {
        let rawCancellation: unknown;
        try {
          rawCancellation = JSON.parse(request.payload);
        } catch {
          return { error: 'Snapshot permohonan pembatalan rusak.' } as const;
        }
        const cancellation = z.object({
          tagihanId: z.string().uuid(),
          nomorTagihan: z.string().min(1),
          pelangganId: z.string().uuid(),
          pelangganNama: z.string().min(1),
          wilayahId: z.string().uuid(),
          periode: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
          nominal: z.string().regex(/^\d+$/),
          alasan: z.string().min(5).max(1000),
        }).safeParse(rawCancellation);
        if (!cancellation.success) return { error: 'Data permohonan pembatalan tidak valid.' } as const;
        const data = cancellation.data;
        const [invoice] = await tx
          .select()
          .from(tagihan)
          .where(eq(tagihan.id, data.tagihanId))
          .for('update')
          .limit(1);
        const [customer] = await tx
          .select({ wilayahId: pelanggan.wilayahId })
          .from(pelanggan)
          .where(eq(pelanggan.id, data.pelangganId))
          .for('update')
          .limit(1);
        if (!customer || customer.wilayahId !== data.wilayahId) {
          return { error: 'Wilayah pelanggan berubah sejak pengajuan. Permohonan harus diajukan ulang oleh petugas wilayah yang sesuai.' } as const;
        }
        if (
          !invoice ||
          invoice.nomorTagihan !== data.nomorTagihan ||
          invoice.pelangganId !== data.pelangganId ||
          invoice.periode !== data.periode ||
          invoice.nominal.toString() !== data.nominal ||
          invoice.status !== TagihanStatus.TERBIT ||
          invoice.dibayar > 0n
        ) {
          return { error: 'Tagihan berubah, sudah dibayar, atau tidak lagi dapat dibatalkan.' } as const;
        }
        await cancelTagihan({ id: invoice.id, alasan: data.alasan, actorId: session.user.id }, tx);
        await tx.update(permintaanPersetujuan).set({
          status: PermintaanPersetujuanStatus.DISETUJUI,
          diputuskanOleh: session.user.id,
          diputuskanPada: new Date(),
          alasan: alasan?.trim() || 'Pembatalan tagihan disetujui Ketua.',
          updatedAt: new Date(),
        }).where(eq(permintaanPersetujuan.id, request.id));
        await withAudit(tx, {
          userId: session.user.id,
          aksi: 'TAGIHAN_PEMBATALAN_DISETUJUI',
          entitas: 'tagihan',
          entitasId: invoice.id,
          dataBaru: { requestId: request.id, alasan: data.alasan, status: TagihanStatus.DIBATALKAN },
        });
        return { success: true as const, keputusan };
      }

      if (isMonthlyReport) {
        let rawReport: unknown;
        try {
          rawReport = JSON.parse(request.payload);
        } catch {
          return { error: 'Snapshot laporan rusak dan tidak dapat diproses.' } as const;
        }
        const reportResult = monthlyReportPayloadSchema.safeParse(rawReport);
        if (!reportResult.success) {
          return { error: 'Snapshot laporan tidak lengkap atau tidak valid.' } as const;
        }
        const report = reportResult.data;
        const [book] = await tx
          .select()
          .from(bukuKas)
          .where(eq(bukuKas.id, report.bukuKasId))
          .for('update')
          .limit(1);
        if (!book || book.periode !== report.periode || book.status !== BukuKasStatus.DITUTUP || !book.ditutupPada || book.ditutupPada.toISOString() !== report.closedAt) {
          return { error: 'Buku kas telah berubah atau tidak lagi berstatus ditutup.' } as const;
        }
        if (
          book.saldoAwal.toString() !== report.saldoAwal ||
          book.totalPemasukan.toString() !== report.totalPemasukan ||
          book.totalPengeluaran.toString() !== report.totalPengeluaran ||
          book.saldoAkhir.toString() !== report.saldoAkhir
        ) {
          return { error: 'Isi buku kas berubah setelah laporan diajukan. Ajukan ulang laporan terbaru.' } as const;
        }
        await tx.update(permintaanPersetujuan).set({
          status: PermintaanPersetujuanStatus.DISETUJUI,
          diputuskanOleh: session.user.id,
          diputuskanPada: new Date(),
          alasan: alasan?.trim() || 'Laporan keuangan disahkan Ketua.',
          updatedAt: new Date(),
        }).where(eq(permintaanPersetujuan.id, request.id));
        await withAudit(tx, {
          userId: session.user.id,
          aksi: 'LAPORAN_KEUANGAN_DISAHKAN',
          entitas: 'permintaan_persetujuan',
          entitasId: request.id,
          dataBaru: {
            periode: report.periode,
            saldoAwal: report.saldoAwal,
            totalPemasukan: report.totalPemasukan,
            totalPengeluaran: report.totalPengeluaran,
            saldoAkhir: report.saldoAkhir,
            expenseCount: report.expenseCount,
          },
        });
        return { success: true as const, keputusan };
      }

      let rawPayload: unknown;
      try {
        rawPayload = JSON.parse(request.payload);
      } catch {
        return { error: 'Data pengajuan rusak dan tidak dapat diproses.' } as const;
      }
      const payloadResult = expenseApprovalPayloadSchema.safeParse(rawPayload);
      if (!payloadResult.success) {
        return { error: 'Data pengajuan tidak lengkap atau tidak valid.' } as const;
      }
      const data = payloadResult.data;
      const [year, month, day] = data.tanggal.split('-').map(Number);
      const transactionDate = new Date(Date.UTC(year, month - 1, day));
      if (
        transactionDate.toISOString().slice(0, 10) !== data.tanggal ||
        data.tanggal.slice(0, 7) !== data.periode
      ) {
        return { error: 'Tanggal dan periode pengajuan tidak konsisten.' } as const;
      }
      const [book] = await tx
        .select()
        .from(bukuKas)
        .where(eq(bukuKas.id, data.bukuKasId))
        .for('update')
        .limit(1);
      if (!book || book.periode !== data.periode) {
        return { error: 'Buku kas untuk periode pengajuan tidak ditemukan.' } as const;
      }
      if (book.status !== BukuKasStatus.DRAFT && book.status !== BukuKasStatus.DIBUKA_KEMBALI) {
        return { error: 'Buku kas sudah ditutup. Pengeluaran tidak dapat direalisasikan.' } as const;
      }

      const deposits = await tx
        .select({ totalDisetor: setoran.totalDisetor })
        .from(setoran)
        .where(
          and(
            eq(setoran.periode, data.periode),
            inArray(setoran.status, [SetoranStatus.DIVERIFIKASI, SetoranStatus.SELISIH])
          )
        );
      const existingTransactions = await tx
        .select({ jenis: kasTransaksi.jenis, nominal: kasTransaksi.nominal })
        .from(kasTransaksi)
        .where(eq(kasTransaksi.bukuKasId, book.id));
      let available = book.saldoAwal;
      for (const deposit of deposits) available += deposit.totalDisetor ?? 0n;
      for (const transaction of existingTransactions) {
        if (transaction.jenis === 'PEMASUKAN') available += transaction.nominal;
        if (transaction.jenis === 'PENGELUARAN') available -= transaction.nominal;
      }
      const nominal = BigInt(data.nominal);
      if (nominal < BATAS_PERSETUJUAN_PENGELUARAN) {
        return { error: 'Nominal pengajuan tidak memenuhi batas persetujuan Ketua.' } as const;
      }
      if (nominal > available) {
        return { error: 'Saldo kas tidak mencukupi untuk menyetujui pengeluaran ini.' } as const;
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
          dicatatOleh: request.diajukanOleh,
        })
        .returning({ id: kasTransaksi.id });
      await tx.insert(pengeluaranKeuangan).values({
        id: expenseId,
        bukuKasId: book.id,
        kasTransaksiId: cashTransaction.id,
        jenis: data.jenis,
        kategori: data.kategori,
        tanggal: transactionDate,
        periode: data.periode,
        penerima: data.penerima,
        nominal,
        nomorBukti: data.nomorBukti,
        keterangan: data.keterangan,
        dicatatOleh: request.diajukanOleh,
      });
      await tx
        .update(permintaanPersetujuan)
        .set({
          status: PermintaanPersetujuanStatus.DISETUJUI,
          diputuskanOleh: session.user.id,
          diputuskanPada: new Date(),
          alasan: alasan?.trim() || 'Disetujui Ketua.',
          updatedAt: new Date(),
        })
        .where(eq(permintaanPersetujuan.id, request.id));
      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'KEUANGAN_PENGELUARAN_SETUJUI',
        entitas: 'pengeluaran_keuangan',
        entitasId: expenseId,
        dataBaru: {
          requestId: request.id,
          nominal: nominal.toString(),
          periode: data.periode,
          dicatatOleh: request.diajukanOleh,
          kasTransaksiId: cashTransaction.id,
        },
      });
      return { success: true as const, keputusan };
    });

    if ('error' in result) return result;
    revalidatePath('/keuangan');
    revalidatePath('/persetujuan');
    revalidatePath('/kas');
    return result;
  } catch {
    return { error: 'Keputusan persetujuan gagal disimpan.' };
  }
}
