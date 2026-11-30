'use server';

import { eq, and, desc, sql, count } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { db } from '@/db';
import { bukuKas, kasTransaksi, setoran, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { BukuKasStatus, Permission } from '@/lib/domain';
import { userHasAnyPermission, userHasPermission } from '@/server/auth/access';
import { withAudit } from '@/server/services/audit';

const createBukuKasSchema = z.object({
  periode: z.string().regex(/^\d{4}-\d{2}$/),
  saldoAwal: z.coerce.number().int().nonnegative(),
  catatan: z.string().max(500).optional().nullable(),
});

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

  try {
    const existing = await db
      .select({ id: bukuKas.id })
      .from(bukuKas)
      .where(eq(bukuKas.periode, validatedPeriode))
      .limit(1);
    if (existing.length > 0) {
      return { error: 'Periode buku kas sudah ada' };
    }

    const result = await db.transaction(async (tx) => {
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

      return { success: true, bukuKasId: newBukuKas.id };
    });

    if ('error' in result) {
      return { error: result.error };
    }

    revalidatePath('/kas');

    redirect(`/kas/${result.bukuKasId}`);
  } catch {
    return { error: 'Gagal membuat buku kas' };
  }
}

export async function closeBukuKas(id: string, _formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PERIODE_TUTUP)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const current = await db.select().from(bukuKas).where(eq(bukuKas.id, id)).limit(1);
  if (current.length === 0) {
    return { error: 'Buku kas tidak ditemukan' };
  }

  if (current[0].status === BukuKasStatus.DITUTUP) {
    return { error: 'Buku kas sudah ditutup' };
  }

  if (current[0].status !== BukuKasStatus.DRAFT) {
    return { error: 'Buku kas harus berstatus DRAFT untuk ditutup' };
  }

  try {
    const setoranResult = await db
      .select({ totalNominal: setoran.totalNominal })
      .from(setoran)
      .where(and(eq(setoran.periode, current[0].periode), eq(setoran.status, 'diterima')));

    const totalSetoran = setoranResult.reduce((sum, s) => sum + s.totalNominal, 0n);

    const kasTransaksiResult = await db
      .select({ nominal: kasTransaksi.nominal, jenis: kasTransaksi.jenis })
      .from(kasTransaksi)
      .where(eq(kasTransaksi.bukuKasId, id));

    let totalPemasukan = totalSetoran;
    let totalPengeluaran = 0n;

    for (const t of kasTransaksiResult) {
      if (t.jenis === 'PEMASUKAN') {
        totalPemasukan += t.nominal;
      } else if (t.jenis === 'PENGELUARAN') {
        totalPengeluaran += t.nominal;
      }
    }

    const saldoAwal = current[0].saldoAwal;
    const saldoAkhir = saldoAwal + totalPemasukan - totalPengeluaran;

    await db.transaction(async (tx) => {
      await tx
        .update(bukuKas)
        .set({
          status: BukuKasStatus.DITUTUP,
          totalPemasukan,
          totalPengeluaran,
          saldoAkhir,
          ditutupOleh: session.user.id,
          ditutupPada: new Date(),
        })
        .where(eq(bukuKas.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'BUKU_KAS_CLOSE',
        entitas: 'buku_kas',
        entitasId: id,
        dataLama: {
          status: current[0].status,
          totalPemasukan: current[0].totalPemasukan.toString(),
          totalPengeluaran: current[0].totalPengeluaran.toString(),
          saldoAkhir: current[0].saldoAkhir.toString(),
        },
        dataBaru: {
          status: BukuKasStatus.DITUTUP,
          totalPemasukan: totalPemasukan.toString(),
          totalPengeluaran: totalPengeluaran.toString(),
          saldoAkhir: saldoAkhir.toString(),
        },
      });
    });

    revalidatePath('/kas');
    revalidatePath(`/kas/${id}`);

    return { success: true };
  } catch {
    return { error: 'Gagal menutup buku kas' };
  }
}

export async function reopenBukuKas(id: string, _formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PERIODE_BUKA)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const current = await db.select().from(bukuKas).where(eq(bukuKas.id, id)).limit(1);
  if (current.length === 0) {
    return { error: 'Buku kas tidak ditemukan' };
  }

  if (current[0].status !== BukuKasStatus.DITUTUP) {
    return { error: 'Buku kas tidak dalam status ditutup' };
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(bukuKas)
        .set({
          status: BukuKasStatus.DIBUKA_KEMBALI,
          dibukaOleh: session.user.id,
          dibukaPada: new Date(),
        })
        .where(eq(bukuKas.id, id));

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'BUKU_KAS_REOPEN',
        entitas: 'buku_kas',
        entitasId: id,
        dataLama: { status: current[0].status },
        dataBaru: { status: BukuKasStatus.DIBUKA_KEMBALI },
      });
    });

    revalidatePath('/kas');
    revalidatePath(`/kas/${id}`);

    return { success: true };
  } catch {
    return { error: 'Gagal membuka kembali buku kas' };
  }
}

export async function addKasTransaksi(bukuKasId: string, formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.KAS_TULIS)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const current = await db.select().from(bukuKas).where(eq(bukuKas.id, bukuKasId)).limit(1);
  if (current.length === 0) {
    return { error: 'Buku kas tidak ditemukan' };
  }

  if (current[0].status !== BukuKasStatus.DRAFT) {
    return { error: 'Buku kas harus berstatus DRAFT untuk menambah transaksi' };
  }

  const jenis = formData.get('jenis');
  const nominal = formData.get('nominal');
  const keterangan = formData.get('keterangan');
  const referensiId = formData.get('referensiId')?.toString() || null;
  const referensiTipe = formData.get('referensiTipe')?.toString() || null;

  if (!jenis || !['PEMASUKAN', 'PENGELUARAN'].includes(jenis.toString())) {
    return { error: 'Jenis transaksi tidak valid' };
  }
  if (!nominal || Number(nominal) <= 0) {
    return { error: 'Nominal harus lebih dari 0' };
  }
  if (!keterangan || typeof keterangan !== 'string' || keterangan.trim().length === 0) {
    return { error: 'Keterangan wajib diisi' };
  }

  try {
    await db.transaction(async (tx) => {
      await tx.insert(kasTransaksi).values({
        bukuKasId,
        jenis: jenis.toString(),
        nominal: BigInt(nominal.toString()),
        keterangan: keterangan.trim(),
        referensiId: referensiId ? referensiId : null,
        referensiTipe: referensiTipe ? referensiTipe : null,
        dicatatOleh: session.user.id,
      });

      await withAudit(tx, {
        userId: session.user.id,
        aksi: 'KAS_TRANSAKSI_CREATE',
        entitas: 'kas_transaksi',
        entitasId: bukuKasId,
        dataBaru: {
          jenis: jenis.toString(),
          nominal: nominal.toString(),
          keterangan: keterangan.trim(),
        },
      });
    });

    revalidatePath('/kas');
    revalidatePath(`/kas/${bukuKasId}`);

    return { success: true };
  } catch {
    return { error: 'Gagal menambah transaksi' };
  }
}

export async function getBukuKasList(searchParams: {
  page?: number;
  search?: string;
  status?: string;
}) {
  const session = await getServerSession();
  if (
    !session?.user ||
    !userHasAnyPermission(session.user, [
      Permission.KAS_TULIS,
      Permission.PERIODE_TUTUP,
      Permission.PERIODE_BUKA,
    ])
  ) {
    return { data: [], total: 0 };
  }

  const PAGE_SIZE = 25;
  const { page = 1, search = '', status = '' } = searchParams;
  const offset = (page - 1) * PAGE_SIZE;

  const conditions = [];
  if (search) {
    conditions.push(sql`${bukuKas.periode} ILIKE ${'%' + search + '%'}`);
  }
  if (status) {
    conditions.push(eq(bukuKas.status, status as BukuKasStatus));
  }

  const whereClause =
    conditions.length > 0
      ? conditions.reduce((acc, c) => (acc ? sql`${acc} AND ${c}` : c))
      : undefined;

  const [bukuKasResult, totalResult] = await Promise.all([
    db
      .select({
        id: bukuKas.id,
        periode: bukuKas.periode,
        saldoAwal: bukuKas.saldoAwal,
        totalPemasukan: bukuKas.totalPemasukan,
        totalPengeluaran: bukuKas.totalPengeluaran,
        saldoAkhir: bukuKas.saldoAkhir,
        status: bukuKas.status,
        ditutupPada: bukuKas.ditutupPada,
        dibukaPada: bukuKas.dibukaPada,
      })
      .from(bukuKas)
      .where(whereClause)
      .orderBy(desc(bukuKas.periode))
      .limit(PAGE_SIZE)
      .offset(offset),
    db.select({ count: count() }).from(bukuKas).where(whereClause),
  ]);

  return {
    data: bukuKasResult,
    total: totalResult[0]?.count ?? 0,
  };
}

export async function getBukuKasDetail(id: string) {
  const session = await getServerSession();
  if (
    !session?.user ||
    !userHasAnyPermission(session.user, [
      Permission.KAS_TULIS,
      Permission.PERIODE_TUTUP,
      Permission.PERIODE_BUKA,
    ])
  ) {
    return null;
  }

  const bukuKasResult = await db
    .select({
      id: bukuKas.id,
      periode: bukuKas.periode,
      saldoAwal: bukuKas.saldoAwal,
      totalPemasukan: bukuKas.totalPemasukan,
      totalPengeluaran: bukuKas.totalPengeluaran,
      saldoAkhir: bukuKas.saldoAkhir,
      status: bukuKas.status,
      ditutupOleh: bukuKas.ditutupOleh,
      ditutupPada: bukuKas.ditutupPada,
      dibukaOleh: bukuKas.dibukaOleh,
      dibukaPada: bukuKas.dibukaPada,
      catatan: bukuKas.catatan,
    })
    .from(bukuKas)
    .where(eq(bukuKas.id, id))
    .limit(1);

  if (bukuKasResult.length === 0) {
    return null;
  }

  const b = bukuKasResult[0];

  const transaksiResult = await db
    .select({
      id: kasTransaksi.id,
      jenis: kasTransaksi.jenis,
      nominal: kasTransaksi.nominal,
      keterangan: kasTransaksi.keterangan,
      referensiId: kasTransaksi.referensiId,
      referensiTipe: kasTransaksi.referensiTipe,
      dicatatOleh: kasTransaksi.dicatatOleh,
      dicatatPada: kasTransaksi.dicatatPada,
      petugasNama: users.name,
    })
    .from(kasTransaksi)
    .leftJoin(users, eq(kasTransaksi.dicatatOleh, users.id))
    .where(eq(kasTransaksi.bukuKasId, id))
    .orderBy(desc(kasTransaksi.dicatatPada));

  const setoranResult = await db
    .select({
      id: setoran.id,
      nomorSetoran: setoran.nomorSetoran,
      totalNominal: setoran.totalNominal,
      dicatatPada: setoran.disetorPada,
      petugasNama: users.name,
    })
    .from(setoran)
    .leftJoin(users, eq(setoran.petugasId, users.id))
    .where(and(eq(setoran.periode, b.periode), eq(setoran.status, 'diterima')))
    .orderBy(desc(setoran.disetorPada));

  return { ...b, transaksi: transaksiResult, setoran: setoranResult };
}
