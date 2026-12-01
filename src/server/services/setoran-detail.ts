import { count, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import { db } from '@/db';
import { setoran, setoranPembayaran, pembayaran, pelanggan, users } from '@/db/schema';
import { SetoranStatus } from '@/lib/domain';

const petugasUser = alias(users, 'setoran_petugas');
const verifikatorUser = alias(users, 'setoran_verifikator');

export interface SetoranDetail {
  id: string;
  nomorSetoran: string;
  petugasId: string;
  periode: string;
  totalNominal: bigint;
  totalDisetor: bigint | null;
  alasanSelisih: string | null;
  status: string;
  disetorPada: Date | null;
  diverifikasiPada: Date | null;
  diverifikasiOleh: string | null;
  catatan: string | null;
  petugasNama: string | null;
  verifikatorNama: string | null;
}

export interface SetoranPembayaranRow {
  id: string;
  pembayaranId: string;
  nominal: bigint;
  pembayaranNomor: string;
  pembayaranNominal: bigint;
  pembayaranMetode: string;
  pembayaranDicatatPada: Date;
  pelangganNama: string;
  pelangganKode: string;
}

export interface SetoranDetailResult {
  setoran: SetoranDetail | null;
  pembayaranList: SetoranPembayaranRow[];
}

export async function getSetoranDetail(id: string): Promise<SetoranDetailResult> {
  const [setoranRow] = await db
    .select({
      id: setoran.id,
      nomorSetoran: setoran.nomorSetoran,
      petugasId: setoran.petugasId,
      periode: setoran.periode,
      totalNominal: setoran.totalNominal,
      totalDisetor: setoran.totalDisetor,
      alasanSelisih: setoran.alasanSelisih,
      status: setoran.status,
      disetorPada: setoran.disetorPada,
      diverifikasiPada: setoran.diverifikasiPada,
      diverifikasiOleh: setoran.diverifikasiOleh,
      catatan: setoran.catatan,
      petugasNama: petugasUser.name,
      verifikatorNama: verifikatorUser.name,
    })
    .from(setoran)
    .leftJoin(petugasUser, eq(setoran.petugasId, petugasUser.id))
    .leftJoin(verifikatorUser, eq(setoran.diverifikasiOleh, verifikatorUser.id))
    .where(eq(setoran.id, id))
    .limit(1);

  const pembayaranList = await db
    .select({
      id: setoranPembayaran.id,
      pembayaranId: setoranPembayaran.pembayaranId,
      nominal: setoranPembayaran.nominal,
      pembayaranNomor: pembayaran.nomorPembayaran,
      pembayaranNominal: pembayaran.nominal,
      pembayaranMetode: pembayaran.metode,
      pembayaranDicatatPada: pembayaran.dicatatPada,
      pelangganNama: pelanggan.nama,
      pelangganKode: pelanggan.nomorPelanggan,
    })
    .from(setoranPembayaran)
    .leftJoin(pembayaran, eq(setoranPembayaran.pembayaranId, pembayaran.id))
    .leftJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
    .where(eq(setoranPembayaran.setoranId, id))
    .orderBy(pembayaran.dicatatPada);

  return {
    setoran: setoranRow as unknown as SetoranDetail | null,
    pembayaranList: pembayaranList as unknown as SetoranPembayaranRow[],
  };
}

export async function listSetoranForDetail(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  periode?: string;
  petugasId?: string;
}): Promise<{
  rows: SetoranDetail[];
  total: number;
}> {
  const { page = 1, pageSize = 25, search, status, periode, petugasId } = params;
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (search) {
    conditions.push(
      or(ilike(setoran.nomorSetoran, `%${search}%`), ilike(users.name, `%${search}%`))
    );
  }
  if (status) {
    conditions.push(eq(setoran.status, status as SetoranStatus));
  }
  if (periode) {
    conditions.push(eq(setoran.periode, periode));
  }
  if (petugasId) {
    conditions.push(eq(setoran.petugasId, petugasId));
  }

  const whereClause =
    conditions.length > 0 ? conditions.reduce((acc, c) => sql`${acc} AND ${c}`) : undefined;

  const [rows, totalResult] = await Promise.all([
    db
      .select({
        id: setoran.id,
        nomorSetoran: setoran.nomorSetoran,
        petugasId: setoran.petugasId,
        periode: setoran.periode,
        totalNominal: setoran.totalNominal,
        totalDisetor: setoran.totalDisetor,
        alasanSelisih: setoran.alasanSelisih,
        status: setoran.status,
        disetorPada: setoran.disetorPada,
        diverifikasiPada: setoran.diverifikasiPada,
        diverifikasiOleh: setoran.diverifikasiOleh,
        catatan: setoran.catatan,
        petugasNama: petugasUser.name,
        verifikatorNama: verifikatorUser.name,
      })
      .from(setoran)
      .leftJoin(petugasUser, eq(setoran.petugasId, petugasUser.id))
      .leftJoin(verifikatorUser, eq(setoran.diverifikasiOleh, verifikatorUser.id))
      .leftJoin(users, eq(setoran.petugasId, users.id))
      .where(whereClause)
      .orderBy(desc(setoran.disetorPada))
      .limit(pageSize)
      .offset(offset),
    db.select({ count: count() }).from(setoran).where(whereClause),
  ]);

  return {
    rows: rows as unknown as SetoranDetail[],
    total: totalResult[0]?.count ?? 0,
  };
}
