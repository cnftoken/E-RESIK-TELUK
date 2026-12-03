import { and, count, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';

import { db } from '@/db';
import { kategori, pelanggan, users, wilayah } from '@/db/schema';
import { decryptNIK } from '@/lib/crypto';
import { PelangganStatus } from '@/lib/domain';

export interface PelangganRow {
  id: string;
  nomorPelanggan: string;
  nama: string;
  nikLast4: string;
  wilayahNama: string | null;
  wilayahKode: string | null;
  kategoriNama: string | null;
  status: string;
  noTelp: string | null;
  email: string | null;
  tanggalDaftar: string;
}

export interface PelangganListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  wilayahId?: string;
  wilayahIds?: string[];
  pelangganId?: string;
}

export interface PelangganListResult {
  rows: PelangganRow[];
  total: number;
}

export async function listPelanggan(
  params: PelangganListParams = {}
): Promise<PelangganListResult> {
  const { page = 1, pageSize = 25, search, status, wilayahId, wilayahIds, pelangganId } = params;
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (search) {
    conditions.push(
      or(
        ilike(pelanggan.nama, `%${search}%`),
        ilike(pelanggan.nomorPelanggan, `%${search}%`),
        ilike(pelanggan.alamat, `%${search}%`),
        sql`${pelanggan.nikEncrypted} LIKE %${search.slice(-4)}%`
      )
    );
  }
  if (status) {
    conditions.push(eq(pelanggan.status, status as PelangganStatus));
  }
  if (wilayahIds) {
    conditions.push(
      wilayahIds.length ? inArray(pelanggan.wilayahId, wilayahIds) : sql`false`
    );
  } else if (wilayahId) {
    conditions.push(eq(pelanggan.wilayahId, wilayahId));
  }
  if (pelangganId) conditions.push(eq(pelanggan.id, pelangganId));
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, totalResult] = await Promise.all([
    db
      .select({
        id: pelanggan.id,
        nomorPelanggan: pelanggan.nomorPelanggan,
        nama: pelanggan.nama,
        nikEncrypted: pelanggan.nikEncrypted,
        nikIv: pelanggan.nikIv,
        nikAuthTag: pelanggan.nikAuthTag,
        nikKeyVersion: pelanggan.nikKeyVersion,
        status: pelanggan.status,
        noTelp: pelanggan.noTelp,
        email: pelanggan.email,
        tanggalDaftar: pelanggan.tanggalDaftar,
        wilayahNama: wilayah.nama,
        wilayahKode: wilayah.kode,
        kategoriNama: kategori.nama,
        verifiedByName: users.name,
      })
      .from(pelanggan)
      .leftJoin(wilayah, eq(pelanggan.wilayahId, wilayah.id))
      .leftJoin(kategori, eq(pelanggan.kategoriId, kategori.id))
      .leftJoin(users, eq(pelanggan.verifiedBy, users.id))
      .where(whereClause)
      .orderBy(desc(pelanggan.createdAt))
      .limit(pageSize)
      .offset(offset),
    db.select({ count: count() }).from(pelanggan).where(whereClause),
  ]);

  const total = totalResult[0]?.count ?? 0;

  const pelangganRows: PelangganRow[] = rows.map((p) => ({
    id: p.id,
    nomorPelanggan: p.nomorPelanggan,
    nama: p.nama,
    nikLast4: p.nikEncrypted
      ? decryptNIK({
          ciphertext: p.nikEncrypted,
          iv: p.nikIv,
          authTag: p.nikAuthTag,
          keyVersion: p.nikKeyVersion,
        }).slice(-4)
      : '****',
    wilayahNama: p.wilayahNama,
    wilayahKode: p.wilayahKode,
    kategoriNama: p.kategoriNama,
    status: p.status,
    noTelp: p.noTelp,
    email: p.email,
    tanggalDaftar: p.tanggalDaftar.toISOString(),
  }));

  return { rows: pelangganRows, total };
}

export interface PelangganDropdown {
  id: string;
  nama: string;
}

export async function listPelangganDropdown(
  params: { wilayahId?: string; wilayahIds?: string[]; pelangganId?: string } = {}
): Promise<PelangganDropdown[]> {
  return db
    .select({ id: pelanggan.id, nama: pelanggan.nama })
    .from(pelanggan)
    .where(
      and(
        params.wilayahIds
          ? params.wilayahIds.length
            ? inArray(pelanggan.wilayahId, params.wilayahIds)
            : sql`false`
          : params.wilayahId
            ? eq(pelanggan.wilayahId, params.wilayahId)
            : undefined,
        params.pelangganId ? eq(pelanggan.id, params.pelangganId) : undefined
      )
    )
    .orderBy(pelanggan.nama);
}
