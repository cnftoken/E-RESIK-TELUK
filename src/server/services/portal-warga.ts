import { and, desc, eq, gte, ne } from 'drizzle-orm';

import { db } from '@/db';
import {
  keluhan,
  pembayaran,
  pelanggan,
  pengangkutan,
  penyuluhan,
  tagihan,
  wilayah,
} from '@/db/schema';
import { PengangkutanStatus, PenyuluhanStatus, TagihanStatus } from '@/lib/domain';
import { listPortalPengumuman } from '@/server/services/pengumuman';

export async function getPelangganIdForUser(userId: string): Promise<string | null> {
  const [customer] = await db
    .select({ id: pelanggan.id })
    .from(pelanggan)
    .where(eq(pelanggan.userId, userId))
    .limit(1);

  return customer?.id ?? null;
}

export async function getPortalWargaData(userId: string) {
  const [customer] = await db
    .select({
      id: pelanggan.id,
      nama: pelanggan.nama,
      nomorPelanggan: pelanggan.nomorPelanggan,
      alamat: pelanggan.alamat,
      rt: pelanggan.rt,
      rw: pelanggan.rw,
      wilayahId: pelanggan.wilayahId,
      kategoriId: pelanggan.kategoriId,
      status: pelanggan.status,
      statusLayanan: pelanggan.statusLayanan,
      tanggalMulaiLayanan: pelanggan.tanggalMulaiLayanan,
      tanggalMulaiPenagihan: pelanggan.tanggalMulaiPenagihan,
      wilayahNama: wilayah.nama,
      wilayahKode: wilayah.kode,
    })
    .from(pelanggan)
    .leftJoin(wilayah, eq(pelanggan.wilayahId, wilayah.id))
    .where(eq(pelanggan.userId, userId))
    .limit(1);

  if (!customer) {
    return {
      customer: null,
      tagihan: [],
      pembayaran: [],
      pengumuman: [],
      pengangkutan: [],
      penyuluhan: [],
      keluhan: [],
    };
  }

  const [bills, payments, announcements, transportSchedules, publicActivities, complaints] =
    await Promise.all([
      db
        .select({
          id: tagihan.id,
          nomorTagihan: tagihan.nomorTagihan,
          periode: tagihan.periode,
          nominal: tagihan.nominal,
          dibayar: tagihan.dibayar,
          status: tagihan.status,
          jatuhTempo: tagihan.jatuhTempo,
        })
        .from(tagihan)
        .where(and(eq(tagihan.pelangganId, customer.id), ne(tagihan.status, TagihanStatus.DRAFT)))
        .orderBy(desc(tagihan.periode)),
      db
        .select({
          id: pembayaran.id,
          nomorPembayaran: pembayaran.nomorPembayaran,
          nominal: pembayaran.nominal,
          metode: pembayaran.metode,
          status: pembayaran.status,
          dicatatPada: pembayaran.dicatatPada,
        })
        .from(pembayaran)
        .where(eq(pembayaran.pelangganId, customer.id))
        .orderBy(desc(pembayaran.dicatatPada)),
      listPortalPengumuman(new Date(), customer.wilayahId, customer.kategoriId),
      customer.wilayahId
        ? db
            .select({
              id: pengangkutan.id,
              nomorJadwal: pengangkutan.nomorJadwal,
              tanggal: pengangkutan.tanggal,
              rute: pengangkutan.rute,
              status: pengangkutan.status,
              catatan: pengangkutan.catatan,
            })
            .from(pengangkutan)
            .where(
              and(
                eq(pengangkutan.targetWilayahId, customer.wilayahId),
                eq(pengangkutan.status, PengangkutanStatus.DIPUBLIKASIKAN),
                gte(pengangkutan.tanggal, new Date())
              )
            )
            .orderBy(pengangkutan.tanggal)
        : Promise.resolve([]),
      db
        .select({
          id: penyuluhan.id,
          judul: penyuluhan.judul,
          jenis: penyuluhan.jenis,
          tanggal: penyuluhan.tanggal,
          lokasi: penyuluhan.lokasi,
          deskripsi: penyuluhan.deskripsi,
        })
        .from(penyuluhan)
        .where(
          and(
            eq(penyuluhan.isPublic, true),
            gte(penyuluhan.tanggal, new Date()),
            ne(penyuluhan.status, PenyuluhanStatus.DRAFT),
            ne(penyuluhan.status, PenyuluhanStatus.DIBATALKAN)
          )
        )
        .orderBy(penyuluhan.tanggal),
      db
        .select({
          id: keluhan.id,
          nomorTiket: keluhan.nomorTiket,
          judul: keluhan.judul,
          status: keluhan.status,
          catatanPenanganan: keluhan.catatanPenanganan,
          createdAt: keluhan.createdAt,
        })
        .from(keluhan)
        .where(eq(keluhan.pelangganId, customer.id))
        .orderBy(desc(keluhan.createdAt)),
    ]);

  return {
    customer,
    tagihan: bills,
    pembayaran: payments,
    pengumuman: announcements,
    pengangkutan: transportSchedules,
    penyuluhan: publicActivities,
    keluhan: complaints,
  };
}
