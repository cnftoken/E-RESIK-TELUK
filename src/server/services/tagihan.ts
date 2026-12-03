import { and, eq, inArray, isNotNull, or, sql } from 'drizzle-orm';

import { db } from '@/db';
import {
  auditLog,
  kreditLedger,
  nomorUrut,
  pembayaran,
  pembayaranAlokasi,
  pelanggan,
  tagihan,
  tarif,
  settings,
} from '@/db/schema';
import {
  PelangganStatus,
  StatusLayananPelanggan,
  StatusPembayaran,
  TagihanStatus,
  TarifStatus,
} from '@/lib/domain';

import { withAudit } from './audit';
import { allocateCustomerCreditFifo } from './credit-allocation';
import { AppError } from './errors';
import { DEFAULT_PENGATURAN, parsePengaturan } from './pengaturan';

export interface GenerateTagihanInput {
  periode: string;
  jatuhTempo?: string;
  wilayahId?: string | null;
  kategoriId?: string | null;
  actorId: string | null;
}

export interface CreateTagihanDraftInput {
  pelangganId: string;
  tarifId: string;
  periode: string;
  nominal: bigint;
  jatuhTempo: Date;
  sumber?: 'otomatis' | 'manual' | 'migrasi';
  actorId: string;
  wilayahId?: string;
}

export interface PublishTagihanInput {
  id: string;
  actorId: string;
  wilayahId?: string;
}

export interface CancelTagihanInput {
  id: string;
  alasan: string;
  actorId: string;
}

export interface GenerateTagihanResult {
  created: number;
  skipped: number;
  message: string;
}

type TagihanExecutor = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function generateTagihanForPeriod(
  input: GenerateTagihanInput,
  executor?: TagihanExecutor
): Promise<GenerateTagihanResult> {
  const { periode, wilayahId, kategoriId, actorId } = input;

  const run = async (tx: TagihanExecutor): Promise<GenerateTagihanResult> => {
    const [settingsRow] = await tx
      .select({ value: settings.value })
      .from(settings)
      .where(eq(settings.key, 'umum'))
      .limit(1);
    const [legacyHeader] = settingsRow
      ? []
      : await tx
          .select({ value: settings.value })
          .from(settings)
          .where(eq(settings.key, 'kop_surat'))
          .limit(1);
    const parsedSettings = settingsRow ? parsePengaturan(settingsRow.value) : DEFAULT_PENGATURAN;
    const invoiceSettings = {
      ...parsedSettings,
      kopSurat: settingsRow
        ? parsedSettings.kopSurat
        : (legacyHeader?.value ?? DEFAULT_PENGATURAN.kopSurat),
    };
    const [year, month] = periode.split('-').map(Number);
    const lastDay = new Date(year, month, 0).getDate();
    const effectiveJatuhTempo = `${periode}-${String(Math.min(invoiceSettings.tanggalJatuhTempo, lastDay)).padStart(2, '0')}`;
    const periodeMulai = new Date(`${periode}-01T00:00:00.000Z`);
    const pelangganConditions = [
      eq(pelanggan.status, PelangganStatus.AKTIF),
      eq(pelanggan.statusLayanan, StatusLayananPelanggan.AKTIF),
      sql`${pelanggan.tanggalMulaiPenagihan} <= ${periodeMulai}`,
    ];
    if (wilayahId) pelangganConditions.push(eq(pelanggan.wilayahId, wilayahId));
    if (kategoriId) pelangganConditions.push(eq(tarif.kategoriId, kategoriId));

    const pelangganWithTarif = await tx
      .select({
        pelangganId: pelanggan.id,
        tarifId: tarif.id,
        nominal: tarif.nominal,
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
    await tx
      .select({ id: pelanggan.id })
      .from(pelanggan)
      .where(inArray(pelanggan.id, customerIds))
      .orderBy(pelanggan.id)
      .for('update');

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
        jatuhTempo: new Date(`${effectiveJatuhTempo}T23:59:59+07:00`),
        pengaturanSnapshot: invoiceSettings,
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
        .select({ id: tagihan.id, nominal: tagihan.nominal, dibayar: tagihan.dibayar })
        .from(tagihan)
        .where(
          and(
            eq(tagihan.pelangganId, customerId),
            or(eq(tagihan.status, TagihanStatus.TERBIT), eq(tagihan.status, TagihanStatus.SEBAGIAN))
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
        [...creditByPayment.entries()].map(([pembayaranId, saldo]) => ({ pembayaranId, saldo }))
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
      userId: actorId,
      action: 'TAGIHAN_GENERATE',
      entity: 'tagihan',
      entityId: `bulk-${periode}`,
      oldData: null,
      newData: JSON.stringify({
        periode,
        jatuhTempo: effectiveJatuhTempo,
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
  };

  if (executor) return run(executor);
  return db.transaction(run);
}

export async function createTagihanDraft(
  input: CreateTagihanDraftInput,
  executor?: TagihanExecutor
): Promise<typeof tagihan.$inferSelect> {
  const { pelangganId, tarifId, periode, nominal, jatuhTempo, sumber, actorId, wilayahId } = input;

  const run = async (tx: TagihanExecutor): Promise<typeof tagihan.$inferSelect> => {
    const customer = await tx
      .select({
        id: pelanggan.id,
        status: pelanggan.status,
        statusLayanan: pelanggan.statusLayanan,
        tanggalMulaiPenagihan: pelanggan.tanggalMulaiPenagihan,
      })
      .from(pelanggan)
      .where(
        and(
          eq(pelanggan.id, pelangganId),
          wilayahId ? eq(pelanggan.wilayahId, wilayahId) : undefined
        )
      )
      .for('update')
      .limit(1);
    if (!customer[0]) {
      throw new AppError('TIDAK_BERHAK');
    }
    const periodeMulai = new Date(`${periode}-01T00:00:00.000Z`);
    if (
      customer[0].status !== PelangganStatus.AKTIF ||
      customer[0].statusLayanan !== StatusLayananPelanggan.AKTIF ||
      !customer[0].tanggalMulaiPenagihan ||
      customer[0].tanggalMulaiPenagihan > periodeMulai
    ) {
      throw new Error('Pelanggan belum aktif ditagihkan pada periode yang dipilih.');
    }

    const [settingsRow] = await tx
      .select({ value: settings.value })
      .from(settings)
      .where(eq(settings.key, 'umum'))
      .limit(1);
    const [legacyHeader] = settingsRow
      ? []
      : await tx
          .select({ value: settings.value })
          .from(settings)
          .where(eq(settings.key, 'kop_surat'))
          .limit(1);
    const invoiceSettings = {
      ...(settingsRow ? parsePengaturan(settingsRow.value) : DEFAULT_PENGATURAN),
      kopSurat: settingsRow
        ? parsePengaturan(settingsRow.value).kopSurat
        : (legacyHeader?.value ?? DEFAULT_PENGATURAN.kopSurat),
    };
    const [sequence] = await tx
      .insert(nomorUrut)
      .values({ prefix: 'TGN', periode, lastNumber: 1 })
      .onConflictDoUpdate({
        target: [nomorUrut.prefix, nomorUrut.periode],
        set: { lastNumber: sql`${nomorUrut.lastNumber} + 1` },
      })
      .returning({ lastNumber: nomorUrut.lastNumber });
    if (!sequence) throw new Error('Nomor tagihan tidak dapat dibuat.');

    const lastNumber = sequence.lastNumber;
    const nomorTagihan = `TGN-${periode.replace('-', '')}-${String(lastNumber).padStart(6, '0')}`;

    const [inserted] = await tx
      .insert(tagihan)
      .values({
        nomorTagihan,
        pelangganId,
        tarifId,
        periode,
        nominal,
        dibayar: 0n,
        status: TagihanStatus.DRAFT,
        jatuhTempo,
        pengaturanSnapshot: invoiceSettings,
      })
      .returning();

    await withAudit(tx, {
      userId: actorId,
      aksi: 'TAGIHAN_DRAFT_CREATE',
      entitas: 'tagihan',
      entitasId: inserted.id,
      dataBaru: {
        nomorTagihan,
        pelangganId,
        periode,
        nominal: nominal.toString(),
        status: TagihanStatus.DRAFT,
        sumber,
      },
    });

    return inserted;
  };

  if (executor) return run(executor);
  return db.transaction(run);
}

export async function publishTagihan(
  input: PublishTagihanInput,
  executor?: TagihanExecutor
): Promise<typeof tagihan.$inferSelect> {
  const { id, actorId, wilayahId } = input;

  const run = async (tx: TagihanExecutor): Promise<typeof tagihan.$inferSelect> => {
    const [current] = await tx
      .select({
        id: tagihan.id,
        status: tagihan.status,
        dibayar: tagihan.dibayar,
        periode: tagihan.periode,
        statusPelanggan: pelanggan.status,
        statusLayanan: pelanggan.statusLayanan,
        tanggalMulaiPenagihan: pelanggan.tanggalMulaiPenagihan,
      })
      .from(tagihan)
      .innerJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
      .where(and(eq(tagihan.id, id), wilayahId ? eq(pelanggan.wilayahId, wilayahId) : undefined))
      .for('update')
      .limit(1);

    if (!current) {
      throw new AppError('TIDAK_BERHAK');
    }

    if (current.status !== TagihanStatus.DRAFT) {
      throw new Error('Hanya tagihan draf yang dapat diterbitkan.');
    }
    const periodeMulai = new Date(`${current.periode}-01T00:00:00.000Z`);
    if (
      current.statusPelanggan !== PelangganStatus.AKTIF ||
      current.statusLayanan !== StatusLayananPelanggan.AKTIF ||
      !current.tanggalMulaiPenagihan ||
      current.tanggalMulaiPenagihan > periodeMulai
    ) {
      throw new Error(
        'Layanan tidak aktif atau belum memasuki periode penagihan; tagihan tidak dapat diterbitkan.'
      );
    }

    const [published] = await tx
      .update(tagihan)
      .set({
        status: TagihanStatus.TERBIT,
        diterbitkanPada: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(tagihan.id, id), eq(tagihan.status, TagihanStatus.DRAFT)))
      .returning();

    if (!published) {
      throw new Error('Status tagihan berubah; muat ulang sebelum menerbitkan.');
    }

    await withAudit(tx, {
      userId: actorId,
      aksi: 'TAGIHAN_PUBLISH',
      entitas: 'tagihan',
      entitasId: id,
      dataLama: { status: current.status },
      dataBaru: { status: TagihanStatus.TERBIT },
    });

    return published;
  };

  if (executor) return run(executor);
  return db.transaction(run);
}

export async function cancelTagihan(
  input: CancelTagihanInput,
  executor?: TagihanExecutor
): Promise<typeof tagihan.$inferSelect> {
  const { id, alasan, actorId } = input;

  const run = async (tx: TagihanExecutor): Promise<typeof tagihan.$inferSelect> => {
    const [current] = await tx
      .select({ id: tagihan.id, status: tagihan.status, dibayar: tagihan.dibayar })
      .from(tagihan)
      .where(eq(tagihan.id, id))
      .for('update')
      .limit(1);

    if (!current) {
      throw new AppError('TIDAK_BERHAK');
    }

    if (current.status !== TagihanStatus.TERBIT) {
      throw new Error('Hanya tagihan terbit yang dapat dibatalkan.');
    }

    if (current.dibayar > 0n) {
      throw new AppError('TAGIHAN_SUDAH_DIBAYAR');
    }

    const [canceled] = await tx
      .update(tagihan)
      .set({
        status: TagihanStatus.DIBATALKAN,
        dibatalkanPada: new Date(),
        dibatalkanOleh: actorId,
        alasanPembatalan: alasan,
        updatedAt: new Date(),
      })
      .where(and(eq(tagihan.id, id), eq(tagihan.status, TagihanStatus.TERBIT)))
      .returning();

    if (!canceled) {
      throw new Error('Status tagihan berubah; muat ulang sebelum membatalkan.');
    }

    await withAudit(tx, {
      userId: actorId,
      aksi: 'TAGIHAN_CANCEL',
      entitas: 'tagihan',
      entitasId: id,
      dataLama: { status: current.status, dibayar: current.dibayar.toString() },
      dataBaru: { status: TagihanStatus.DIBATALKAN, alasan },
    });

    return canceled;
  };

  if (executor) return run(executor);
  return db.transaction(run);
}
