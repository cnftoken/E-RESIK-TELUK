import { and, count, desc, eq, gte, ilike, isNull, lt, or, sql } from 'drizzle-orm';

import { db } from '@/db';
import {
  kreditLedger,
  nomorUrut,
  pembayaran,
  pembayaranAlokasi,
  pembayaranRekonsiliasi,
  pelanggan,
  setoran,
  setoranPembayaran,
  tagihan,
  users,
} from '@/db/schema';
import {
  PembayaranMetode,
  PelangganStatus,
  Permission,
  SetoranStatus,
  TagihanStatus,
  UserRole,
  hasPermission,
} from '@/lib/domain';
import { periodeWib, tanggalWib } from '@/lib/wib';

import { withAudit } from './audit';
import { allocatePaymentFifo } from './payment-allocation';

export interface RecordPaymentInput {
  pelangganId: string;
  nominal: bigint;
  metode: PembayaranMetode;
  referensi: string | null;
  idempotencyKey: string;
  dicatatPada: Date;
  dicatatOleh: string;
  isFieldOfficer: boolean;
  wilayahId?: string;
}

export interface RecordPaymentResult {
  id: string;
  nomorKuitansi: string;
}

type PaymentExecutor = Parameters<Parameters<typeof db.transaction>[0]>[0];

function nomorPembayaranWib(tanggal: Date, sequence: number): string {
  const year = periodeWib(tanggal).slice(0, 4);
  return `KW-${year}-${String(sequence).padStart(6, '0')}`;
}

async function nextSequence(tx: PaymentExecutor, prefix: string, periode: string): Promise<number> {
  const rows = await tx
    .insert(nomorUrut)
    .values({ prefix, periode, lastNumber: 1 })
    .onConflictDoUpdate({
      target: [nomorUrut.prefix, nomorUrut.periode],
      set: { lastNumber: sql`${nomorUrut.lastNumber} + 1` },
    })
    .returning({ lastNumber: nomorUrut.lastNumber });
  return rows[0]?.lastNumber ?? 1;
}

export async function recordPayment(
  tx: PaymentExecutor,
  input: RecordPaymentInput
): Promise<RecordPaymentResult> {
  const { pelangganId, nominal, metode, referensi, idempotencyKey, dicatatPada } = input;
  const fieldOfficerWilayahId = input.isFieldOfficer ? input.wilayahId : undefined;
  if (input.isFieldOfficer && !fieldOfficerWilayahId) {
    throw new Error('Wilayah belum ditetapkan untuk akun petugas ini.');
  }

  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${idempotencyKey}, 0))`);
  const existing = await tx
    .select({
      id: pembayaran.id,
      nomorPembayaran: pembayaran.nomorPembayaran,
      pelangganId: pembayaran.pelangganId,
    })
    .from(pembayaran)
    .where(eq(pembayaran.idempotencyKey, idempotencyKey))
    .limit(1);
  if (existing[0]) {
    if (existing[0].pelangganId !== pelangganId) {
      throw new Error('IDEMPOTENCY_KEY_CONFLICT');
    }
    if (fieldOfficerWilayahId) {
      const scopedCustomer = await tx
        .select({ id: pelanggan.id })
        .from(pelanggan)
        .where(and(eq(pelanggan.id, pelangganId), eq(pelanggan.wilayahId, fieldOfficerWilayahId)))
        .limit(1);
      if (!scopedCustomer[0]) {
        throw new Error('Pelanggan tidak ditemukan atau di luar wilayah tugas.');
      }
    }
    return { id: existing[0].id, nomorKuitansi: existing[0].nomorPembayaran };
  }

  const customerConditions = [
    eq(pelanggan.id, pelangganId),
    eq(pelanggan.status, PelangganStatus.AKTIF),
  ];
  if (fieldOfficerWilayahId) {
    customerConditions.push(eq(pelanggan.wilayahId, fieldOfficerWilayahId));
  }
  const customer = await tx
    .select({ id: pelanggan.id, nama: pelanggan.nama })
    .from(pelanggan)
    .where(and(...customerConditions))
    .for('update')
    .limit(1);
  if (!customer[0]) throw new Error('Pelanggan tidak ditemukan atau tidak aktif.');

  const openInvoices = await tx
    .select({
      id: tagihan.id,
      nominal: tagihan.nominal,
      dibayar: tagihan.dibayar,
      status: tagihan.status,
      jatuhTempo: tagihan.jatuhTempo,
    })
    .from(tagihan)
    .where(
      and(
        eq(tagihan.pelangganId, pelangganId),
        or(eq(tagihan.status, TagihanStatus.TERBIT), eq(tagihan.status, TagihanStatus.SEBAGIAN))
      )
    )
    .orderBy(tagihan.jatuhTempo, tagihan.periode)
    .for('update');

  const allocationResult = allocatePaymentFifo(
    openInvoices.map((invoice) => ({
      tagihanId: invoice.id,
      nominal: invoice.nominal,
      dibayar: invoice.dibayar,
    })),
    nominal
  );
  const invoiceById = new Map(openInvoices.map((invoice) => [invoice.id, invoice]));
  const allocations = allocationResult.allocations.map((allocation) => {
    const invoice = invoiceById.get(allocation.tagihanId);
    if (!invoice) throw new Error('Tagihan alokasi tidak ditemukan.');
    const dibayar = invoice.dibayar + allocation.nominal;
    return {
      tagihanId: allocation.tagihanId,
      nominal: allocation.nominal,
      dibayar,
      status: dibayar >= invoice.nominal ? TagihanStatus.LUNAS : TagihanStatus.SEBAGIAN,
    };
  });
  const remaining = allocationResult.kredit;

  const periodWib = periodeWib(dicatatPada);
  const period = periodWib.slice(0, 4);
  const sequence = await nextSequence(tx, 'KW', period);
  const nomorKuitansi = nomorPembayaranWib(dicatatPada, sequence);

  const paymentRows = await tx
    .insert(pembayaran)
    .values({
      nomorPembayaran: nomorKuitansi,
      tagihanId: allocations[0]?.tagihanId ?? null,
      pelangganId,
      nominal,
      metode,
      referensi,
      idempotencyKey,
      dicatatOleh: input.dicatatOleh,
      dicatatPada,
    })
    .returning({ id: pembayaran.id });
  const newPaymentId = paymentRows[0].id;

  if (allocations.length > 0) {
    await tx.insert(pembayaranAlokasi).values(
      allocations.map((allocation) => ({
        pembayaranId: newPaymentId,
        tagihanId: allocation.tagihanId,
        nominal: allocation.nominal,
      }))
    );
    for (const allocation of allocations) {
      await tx
        .update(tagihan)
        .set({ dibayar: allocation.dibayar, status: allocation.status, updatedAt: new Date() })
        .where(eq(tagihan.id, allocation.tagihanId));
    }
  }

  if (remaining > 0n) {
    await tx.insert(kreditLedger).values({
      pelangganId,
      pembayaranId: newPaymentId,
      tipe: 'penerimaan',
      mutasi: remaining,
      idempotencyKey: `pembayaran:${newPaymentId}:kredit`,
      catatan: 'Kelebihan pembayaran; saldo kredit pelanggan.',
    });
  }

  if (metode === PembayaranMetode.TUNAI && input.isFieldOfficer) {
    const dateKey = tanggalWib(dicatatPada);
    const dayStart = new Date(`${dateKey}T00:00:00+07:00`);
    const nextDayStart = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${`setoran:${input.dicatatOleh}:${dateKey}`}, 0))`
    );

    const activeDepositRows = await tx
      .select({ id: setoran.id })
      .from(setoran)
      .where(
        and(
          eq(setoran.petugasId, input.dicatatOleh),
          eq(setoran.status, SetoranStatus.DIAJUKAN),
          isNull(setoran.totalDisetor),
          gte(setoran.disetorPada, dayStart),
          lt(setoran.disetorPada, nextDayStart)
        )
      )
      .for('update')
      .limit(1);

    let depositId = activeDepositRows[0]?.id;
    if (!depositId) {
      const depositSequence = await nextSequence(tx, 'STR', periodWib);
      const nomorSetoran = `STR-${periodWib.replace('-', '')}-${String(depositSequence).padStart(6, '0')}`;
      const createdDeposit = await tx
        .insert(setoran)
        .values({
          nomorSetoran,
          petugasId: input.dicatatOleh,
          periode: periodWib,
          totalNominal: 0n,
          totalDisetor: null,
          status: SetoranStatus.DIAJUKAN,
          disetorPada: dicatatPada,
          catatan: 'Setoran tunai harian dibuat otomatis dari pembayaran petugas.',
        })
        .returning({ id: setoran.id });
      if (!createdDeposit[0]) throw new Error('Setoran harian tidak dapat dibuat.');
      depositId = createdDeposit[0].id;
    }

    await tx.insert(setoranPembayaran).values({
      setoranId: depositId,
      pembayaranId: newPaymentId,
      nominal,
    });
    await tx
      .update(setoran)
      .set({ totalNominal: sql`${setoran.totalNominal} + ${nominal}`, updatedAt: new Date() })
      .where(eq(setoran.id, depositId));
  }

  await withAudit(tx, {
    userId: input.dicatatOleh,
    aksi: 'PEMBAYARAN_CREATE',
    entitas: 'pembayaran',
    entitasId: newPaymentId,
    dataBaru: {
      nomorKuitansi,
      pelangganId,
      pelangganNama: customer[0].nama,
      nominal: nominal.toString(),
      metode,
      referensi,
      dicatatPada: dicatatPada.toISOString(),
      alokasi: allocations.map((allocation) => ({
        tagihanId: allocation.tagihanId,
        nominal: allocation.nominal.toString(),
      })),
      kredit: remaining.toString(),
    },
  });

  return { id: newPaymentId, nomorKuitansi };
}

export interface PembayaranRow {
  id: string;
  nomorPembayaran: string;
  tagihanId: string | null;
  pelangganId: string;
  nominal: bigint;
  metode: string;
  referensi: string | null;
  idempotencyKey: string;
  dicatatPada: Date;
  dibatalkanPada: Date | null;
  pelangganNama: string | null;
  pelangganKode: string | null;
  tagihanNomor: string | null;
  dicatatOlehNama: string | null;
  status: string;
}

export interface PembayaranListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  metode?: string;
  pelangganId?: string;
  wilayahId?: string;
}

export async function listPembayaran(params: PembayaranListParams = {}): Promise<{
  rows: PembayaranRow[];
  total: number;
}> {
  const { page = 1, pageSize = 25, search, metode, pelangganId, wilayahId } = params;
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (search) {
    conditions.push(
      or(
        ilike(pembayaran.nomorPembayaran, `%${search}%`),
        ilike(pelanggan.nama, `%${search}%`),
        ilike(pelanggan.nomorPelanggan, `%${search}%`)
      )
    );
  }
  if (metode) {
    conditions.push(eq(pembayaran.metode, metode));
  }
  if (pelangganId) {
    conditions.push(eq(pembayaran.pelangganId, pelangganId));
  }
  if (wilayahId) {
    conditions.push(eq(pelanggan.wilayahId, wilayahId));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, totalResult] = await Promise.all([
    db
      .select({
        id: pembayaran.id,
        nomorPembayaran: pembayaran.nomorPembayaran,
        tagihanId: pembayaran.tagihanId,
        pelangganId: pembayaran.pelangganId,
        nominal: pembayaran.nominal,
        metode: pembayaran.metode,
        referensi: pembayaran.referensi,
        idempotencyKey: pembayaran.idempotencyKey,
        dicatatPada: pembayaran.dicatatPada,
        dibatalkanPada: pembayaran.dibatalkanPada,
        pelangganNama: pelanggan.nama,
        pelangganKode: pelanggan.nomorPelanggan,
        tagihanNomor: tagihan.nomorTagihan,
        dicatatOlehNama: users.name,
      })
      .from(pembayaran)
      .leftJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
      .leftJoin(tagihan, eq(pembayaran.tagihanId, tagihan.id))
      .leftJoin(users, eq(pembayaran.dicatatOleh, users.id))
      .where(whereClause)
      .orderBy(desc(pembayaran.dicatatPada))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ count: count() })
      .from(pembayaran)
      .leftJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
      .where(whereClause),
  ]);

  return {
    rows: rows as unknown as PembayaranRow[],
    total: totalResult[0]?.count ?? 0,
  };
}

export async function getPembayaranById(id: string): Promise<PembayaranRow | null> {
  const [row] = await db
    .select({
      id: pembayaran.id,
      nomorPembayaran: pembayaran.nomorPembayaran,
      tagihanId: pembayaran.tagihanId,
      pelangganId: pembayaran.pelangganId,
      nominal: pembayaran.nominal,
      metode: pembayaran.metode,
      referensi: pembayaran.referensi,
      idempotencyKey: pembayaran.idempotencyKey,
      dicatatPada: pembayaran.dicatatPada,
      dibatalkanPada: pembayaran.dibatalkanPada,
      pelangganNama: pelanggan.nama,
      pelangganKode: pelanggan.nomorPelanggan,
      tagihanNomor: tagihan.nomorTagihan,
      dicatatOlehNama: users.name,
    })
    .from(pembayaran)
    .leftJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
    .leftJoin(tagihan, eq(pembayaran.tagihanId, tagihan.id))
    .leftJoin(users, eq(pembayaran.dicatatOleh, users.id))
    .where(eq(pembayaran.id, id))
    .limit(1);

  if (!row) return null;
  return row as unknown as PembayaranRow;
}

export interface PembayaranDetail {
  id: string;
  nomorPembayaran: string;
  tagihanId: string | null;
  pelangganId: string;
  nominal: bigint;
  metode: string;
  referensi: string | null;
  idempotencyKey: string;
  dicatatPada: Date;
  dibatalkanPada: Date | null;
  status: string;
  dicatatOleh: string | null;
  dibatalkanOleh: string | null;
  alasanPembatalan: string | null;
  pelangganNama: string | null;
  pelangganKode: string | null;
  pelangganAlamat: string | null;
  pelangganRt: string | null;
  pelangganRw: string | null;
  tagihanNomor: string | null;
  tagihanPeriode: string | null;
  dicatatOlehNama: string | null;
  dibatalkanOlehNama: string | null;
  allocations: Array<{
    tagihanId: string;
    nomorTagihan: string;
    periode: string;
    nominal: bigint;
  }>;
  creditBalance: bigint;
  requiresReconciliation: boolean;
}

export async function getPembayaranDetail(
  id: string,
  wilayahId?: string
): Promise<PembayaranDetail | null> {
  const dibatalkanOlehUser = users;

  const [row] = await db
    .select({
      id: pembayaran.id,
      nomorPembayaran: pembayaran.nomorPembayaran,
      tagihanId: pembayaran.tagihanId,
      pelangganId: pembayaran.pelangganId,
      nominal: pembayaran.nominal,
      metode: pembayaran.metode,
      referensi: pembayaran.referensi,
      idempotencyKey: pembayaran.idempotencyKey,
      dicatatPada: pembayaran.dicatatPada,
      dibatalkanPada: pembayaran.dibatalkanPada,
      status: pembayaran.status,
      dicatatOleh: pembayaran.dicatatOleh,
      dibatalkanOleh: pembayaran.dibatalkanOleh,
      alasanPembatalan: pembayaran.alasanPembatalan,
      pelangganNama: pelanggan.nama,
      pelangganKode: pelanggan.nomorPelanggan,
      pelangganAlamat: pelanggan.alamat,
      pelangganRt: pelanggan.rt,
      pelangganRw: pelanggan.rw,
      tagihanNomor: tagihan.nomorTagihan,
      tagihanPeriode: tagihan.periode,
      dicatatOlehNama: users.name,
      dibatalkanOlehNama: dibatalkanOlehUser.name,
    })
    .from(pembayaran)
    .leftJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
    .leftJoin(tagihan, eq(pembayaran.tagihanId, tagihan.id))
    .leftJoin(users, eq(pembayaran.dicatatOleh, users.id))
    .leftJoin(dibatalkanOlehUser, eq(pembayaran.dibatalkanOleh, dibatalkanOlehUser.id))
    .where(
      wilayahId
        ? and(eq(pembayaran.id, id), eq(pelanggan.wilayahId, wilayahId))
        : eq(pembayaran.id, id)
    )
    .limit(1);

  if (!row) return null;

  const allocations = await db
    .select({
      tagihanId: pembayaranAlokasi.tagihanId,
      nomorTagihan: tagihan.nomorTagihan,
      periode: tagihan.periode,
      nominal: pembayaranAlokasi.nominal,
    })
    .from(pembayaranAlokasi)
    .innerJoin(tagihan, eq(pembayaranAlokasi.tagihanId, tagihan.id))
    .where(eq(pembayaranAlokasi.pembayaranId, id));

  const creditEntries = await db
    .select({ mutasi: kreditLedger.mutasi })
    .from(kreditLedger)
    .where(eq(kreditLedger.pembayaranId, id));
  const creditBalance = creditEntries.reduce((sum, entry) => sum + entry.mutasi, 0n);

  const legacyReconciliation = await db
    .select({ id: pembayaranRekonsiliasi.id })
    .from(pembayaranRekonsiliasi)
    .where(eq(pembayaranRekonsiliasi.pembayaranId, id))
    .limit(1);

  return {
    ...(row as unknown as Omit<
      PembayaranDetail,
      'allocations' | 'creditBalance' | 'requiresReconciliation'
    >),
    allocations: allocations as unknown as Array<{
      tagihanId: string;
      nomorTagihan: string;
      periode: string;
      nominal: bigint;
    }>,
    creditBalance,
    requiresReconciliation: legacyReconciliation.length > 0,
  };
}

export function canRecordPembayaran(role: string): boolean {
  return hasPermission(role as UserRole, Permission.PEMBAYARAN_CATAT);
}

export function canCancelPembayaran(role: string): boolean {
  return hasPermission(role as UserRole, Permission.PEMBAYARAN_AJUKAN_BATAL);
}
