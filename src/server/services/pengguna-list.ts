import { and, count, desc, eq, ilike, or, sql } from 'drizzle-orm';

import { db } from '@/db';
import { pelanggan, userRegistrationRequest, users, wilayah } from '@/db/schema';
import { PendaftaranWargaStatus, PelangganStatus, UserRole } from '@/lib/domain';

export interface PenggunaRow {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone: string | null;
  wilayahId: string | null;
  isActive: boolean;
  createdAt: Date;
  wilayahNama: string | null;
  pelangganId: string | null;
  pendingRegistration: boolean;
}

export interface PenggunaListParams {
  page?: number;
  pageSize?: number;
  search?: string;
}

export interface PenggunaListResult {
  rows: PenggunaRow[];
  total: number;
}

export async function listPengguna(params: PenggunaListParams = {}): Promise<PenggunaListResult> {
  const { page = 1, pageSize = 25, search } = params;
  const offset = (page - 1) * pageSize;

  const whereClause = search
    ? or(
        ilike(users.name, `%${search}%`),
        ilike(users.email, `%${search}%`),
        ilike(users.phone, `%${search}%`)
      )
    : undefined;

  const [rows, totalResult] = await Promise.all([
    db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
        phone: users.phone,
        wilayahId: users.wilayahId,
        isActive: users.isActive,
        createdAt: users.createdAt,
        wilayahNama: wilayah.nama,
        pelangganId: pelanggan.id,
        pendingRegistration: sql<boolean>`${userRegistrationRequest.id} IS NOT NULL`,
      })
      .from(users)
      .leftJoin(wilayah, eq(users.wilayahId, wilayah.id))
      .leftJoin(pelanggan, eq(pelanggan.userId, users.id))
      .leftJoin(
        userRegistrationRequest,
        and(
          eq(userRegistrationRequest.userId, users.id),
          eq(userRegistrationRequest.status, PendaftaranWargaStatus.PENDING)
        )
      )
      .where(whereClause)
      .orderBy(desc(users.createdAt))
      .limit(pageSize)
      .offset(offset),
    db.select({ count: count() }).from(users).where(whereClause),
  ]);

  return {
    rows: rows as unknown as PenggunaRow[],
    total: totalResult[0]?.count ?? 0,
  };
}


export async function listAvailableResidentCustomers() {
  return db
    .select({
      id: pelanggan.id,
      nama: pelanggan.nama,
      nomorPelanggan: pelanggan.nomorPelanggan,
    })
    .from(pelanggan)
    .where(and(eq(pelanggan.status, PelangganStatus.AKTIF), sql`${pelanggan.userId} IS NULL`))
    .orderBy(pelanggan.nama);
}
