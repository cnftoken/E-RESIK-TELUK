import 'server-only';

import { fromZonedTime } from 'date-fns-tz';
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';

import { db } from '@/db';
import {
  kegiatanPeserta,
  kendaraan,
  kendalaOperasional,
  pelanggan,
  pengangkutan,
  petugasLapangan,
  penyuluhan,
  rute,
  users,
  wilayah,
} from '@/db/schema';
import {
  KendalaOperasionalStatus,
  PengangkutanRealisasiStatus,
  PengangkutanStatus,
  PenyuluhanJenis,
  PenyuluhanStatus,
} from '@/lib/domain';
import { WIB_TIMEZONE } from '@/lib/wib';
import { withAudit } from '@/server/services/audit';
import { generateNomorBerurutan } from '@/server/services/nomor-generator';

export async function getOperasionalData(wilayahId?: string) {
  const [wilayahList, routes, vehicles, fieldStaff, schedules, issues] = await Promise.all([
    db
      .select({ id: wilayah.id, nama: wilayah.nama })
      .from(wilayah)
      .where(and(eq(wilayah.isActive, true), wilayahId ? eq(wilayah.id, wilayahId) : undefined))
      .orderBy(wilayah.nama),
    db
      .select({
        id: rute.id,
        kode: rute.kode,
        nama: rute.nama,
        wilayahId: rute.wilayahId,
        aktif: rute.aktif,
      })
      .from(rute)
      .where(wilayahId ? eq(rute.wilayahId, wilayahId) : undefined)
      .orderBy(rute.nama),
    db
      .select({
        id: kendaraan.id,
        nomorPolisi: kendaraan.nomorPolisi,
        jenis: kendaraan.jenis,
        wilayahId: kendaraan.wilayahId,
        aktif: kendaraan.aktif,
      })
      .from(kendaraan)
      .where(wilayahId ? eq(kendaraan.wilayahId, wilayahId) : undefined)
      .orderBy(kendaraan.nomorPolisi),
    db
      .select({
        id: petugasLapangan.id,
        nama: petugasLapangan.nama,
        wilayahId: petugasLapangan.wilayahId,
        aktif: petugasLapangan.aktif,
      })
      .from(petugasLapangan)
      .where(wilayahId ? eq(petugasLapangan.wilayahId, wilayahId) : undefined)
      .orderBy(petugasLapangan.nama),
    db
      .select({
        id: pengangkutan.id,
        nomorJadwal: pengangkutan.nomorJadwal,
        tanggal: pengangkutan.tanggal,
        status: pengangkutan.status,
        realisasiStatus: pengangkutan.realisasiStatus,
        alasanBatal: pengangkutan.alasanBatal,
        catatan: pengangkutan.catatan,
        frekuensi: pengangkutan.frekuensi,
        petugasLapanganIds: pengangkutan.petugasLapanganIds,
        dokumentasi: pengangkutan.dokumentasi,
        wilayah: wilayah.nama,
        rute: rute.nama,
        kendaraan: kendaraan.nomorPolisi,
      })
      .from(pengangkutan)
      .leftJoin(wilayah, eq(pengangkutan.targetWilayahId, wilayah.id))
      .leftJoin(rute, eq(pengangkutan.ruteId, rute.id))
      .leftJoin(kendaraan, eq(pengangkutan.kendaraanId, kendaraan.id))
      .where(wilayahId ? eq(pengangkutan.targetWilayahId, wilayahId) : undefined)
      .orderBy(desc(pengangkutan.tanggal))
      .limit(50),
    db
      .select({
        id: kendalaOperasional.id,
        judul: kendalaOperasional.judul,
        deskripsi: kendalaOperasional.deskripsi,
        status: kendalaOperasional.status,
        createdAt: kendalaOperasional.createdAt,
        wilayah: wilayah.nama,
        nomorJadwal: pengangkutan.nomorJadwal,
      })
      .from(kendalaOperasional)
      .innerJoin(wilayah, eq(kendalaOperasional.wilayahId, wilayah.id))
      .leftJoin(pengangkutan, eq(kendalaOperasional.pengangkutanId, pengangkutan.id))
      .where(
        and(
          ne(kendalaOperasional.status, KendalaOperasionalStatus.SELESAI),
          wilayahId ? eq(kendalaOperasional.wilayahId, wilayahId) : undefined
        )
      )
      .orderBy(desc(kendalaOperasional.createdAt))
      .limit(50),
  ]);

  return { wilayahList, routes, vehicles, fieldStaff, schedules, issues };
}

export async function getPenyuluhanData() {
  const [activityList, customers, responsibleUsers] = await Promise.all([
    db
      .select({
        id: penyuluhan.id,
        nomorKegiatan: penyuluhan.nomorKegiatan,
        judul: penyuluhan.judul,
        jenis: penyuluhan.jenis,
        tanggal: penyuluhan.tanggal,
        lokasi: penyuluhan.lokasi,
        status: penyuluhan.status,
        isPublic: penyuluhan.isPublic,
        deskripsi: penyuluhan.deskripsi,
        dokumentasi: penyuluhan.dokumentasi,
        penanggungJawab: users.name,
        pesertaCount: sql<number>`(
          select count(*)::int from ${kegiatanPeserta}
          where ${kegiatanPeserta.kegiatanId} = ${penyuluhan.id}
        )`,
      })
      .from(penyuluhan)
      .leftJoin(users, eq(penyuluhan.penanggungJawabId, users.id))
      .orderBy(desc(penyuluhan.tanggal))
      .limit(50),
    db
      .select({ id: pelanggan.id, nama: pelanggan.nama, nomorPelanggan: pelanggan.nomorPelanggan })
      .from(pelanggan)
      .orderBy(pelanggan.nama),
    db
      .select({ id: users.id, nama: users.name })
      .from(users)
      .where(eq(users.isActive, true))
      .orderBy(users.name),
  ]);
  const participants = activityList.length
    ? await db
        .select({
          id: kegiatanPeserta.id,
          kegiatanId: kegiatanPeserta.kegiatanId,
          nama: kegiatanPeserta.nama,
          hadir: kegiatanPeserta.hadir,
        })
        .from(kegiatanPeserta)
        .where(
          inArray(
            kegiatanPeserta.kegiatanId,
            activityList.map((activity) => activity.id)
          )
        )
        .orderBy(kegiatanPeserta.nama)
    : [];
  return { activityList, customers, responsibleUsers, participants };
}

export async function createRoute(
  input: { nama: string; deskripsi: string | null; wilayahId: string },
  actorId: string,
  assignedWilayahId?: string
) {
  if (assignedWilayahId && input.wilayahId !== assignedWilayahId) {
    throw new Error('Wilayah berada di luar cakupan tugas.');
  }
  return db.transaction(async (tx) => {
    const [region] = await tx
      .select({ id: wilayah.id })
      .from(wilayah)
      .where(and(eq(wilayah.id, input.wilayahId), eq(wilayah.isActive, true)))
      .limit(1);
    if (!region) throw new Error('Wilayah tidak ditemukan atau tidak aktif');
    const kode = await generateNomorBerurutan(tx, 'RTE', new Date());
    const [created] = await tx
      .insert(rute)
      .values({ ...input, kode })
      .returning();
    await withAudit(tx, {
      userId: actorId,
      aksi: 'create',
      entitas: 'rute',
      entitasId: created.id,
      dataBaru: created,
    });
    return created.id;
  });
}

export async function assignRouteRegion(id: string, wilayahId: string, actorId: string) {
  return db.transaction(async (tx) => {
    const [route] = await tx
      .select({ id: rute.id, wilayahId: rute.wilayahId })
      .from(rute)
      .where(eq(rute.id, id))
      .for('update')
      .limit(1);
    if (!route) throw new Error('Rute tidak ditemukan');

    const [region] = await tx
      .select({ id: wilayah.id, nama: wilayah.nama, isActive: wilayah.isActive })
      .from(wilayah)
      .where(eq(wilayah.id, wilayahId))
      .limit(1);
    if (!region || !region.isActive) throw new Error('Wilayah aktif tidak ditemukan');

    const schedules = await tx
      .select({ wilayahId: pengangkutan.targetWilayahId })
      .from(pengangkutan)
      .where(eq(pengangkutan.ruteId, id));
    if (schedules.some((schedule) => schedule.wilayahId !== wilayahId)) {
      throw new Error(
        'Wilayah rute tidak dapat diubah karena sudah digunakan pada jadwal wilayah lain.'
      );
    }
    if (route.wilayahId === wilayahId) return;

    await tx
      .update(rute)
      .set({ wilayahId, updatedAt: new Date() })
      .where(eq(rute.id, id));
    await withAudit(tx, {
      userId: actorId,
      aksi: 'assign_region',
      entitas: 'rute',
      entitasId: id,
      dataLama: { wilayahId: route.wilayahId },
      dataBaru: { wilayahId, wilayahNama: region.nama },
    });
  });
}

export async function createVehicle(
  input: { nomorPolisi: string; jenis: string; kapasitas: number | null; wilayahId: string },
  actorId: string,
  assignedWilayahId?: string
) {
  if (assignedWilayahId && input.wilayahId !== assignedWilayahId) {
    throw new Error('Wilayah berada di luar cakupan tugas.');
  }
  return db.transaction(async (tx) => {
    const [region] = await tx
      .select({ id: wilayah.id })
      .from(wilayah)
      .where(and(eq(wilayah.id, input.wilayahId), eq(wilayah.isActive, true)))
      .limit(1);
    if (!region) throw new Error('Wilayah tidak ditemukan atau tidak aktif');
    const [created] = await tx.insert(kendaraan).values(input).returning();
    await withAudit(tx, {
      userId: actorId,
      aksi: 'create',
      entitas: 'kendaraan',
      entitasId: created.id,
      dataBaru: created,
    });
    return created.id;
  });
}

export async function assignVehicleRegion(id: string, wilayahId: string, actorId: string) {
  return db.transaction(async (tx) => {
    const [vehicle] = await tx
      .select({ id: kendaraan.id, wilayahId: kendaraan.wilayahId })
      .from(kendaraan)
      .where(eq(kendaraan.id, id))
      .for('update')
      .limit(1);
    if (!vehicle) throw new Error('Kendaraan tidak ditemukan');

    const [region] = await tx
      .select({ id: wilayah.id, nama: wilayah.nama, isActive: wilayah.isActive })
      .from(wilayah)
      .where(eq(wilayah.id, wilayahId))
      .limit(1);
    if (!region || !region.isActive) throw new Error('Wilayah aktif tidak ditemukan');

    const schedules = await tx
      .select({ wilayahId: pengangkutan.targetWilayahId })
      .from(pengangkutan)
      .where(eq(pengangkutan.kendaraanId, id));
    if (schedules.some((schedule) => schedule.wilayahId !== wilayahId)) {
      throw new Error(
        'Wilayah kendaraan tidak dapat diubah karena sudah digunakan pada jadwal wilayah lain.'
      );
    }
    if (vehicle.wilayahId === wilayahId) return;

    await tx
      .update(kendaraan)
      .set({ wilayahId, updatedAt: new Date() })
      .where(eq(kendaraan.id, id));
    await withAudit(tx, {
      userId: actorId,
      aksi: 'assign_region',
      entitas: 'kendaraan',
      entitasId: id,
      dataLama: { wilayahId: vehicle.wilayahId },
      dataBaru: { wilayahId, wilayahNama: region.nama },
    });
  });
}

export async function assignFieldStaffRegion(
  id: string,
  wilayahId: string,
  actorId: string
) {
  return db.transaction(async (tx) => {
    const [staff] = await tx
      .select({ id: petugasLapangan.id, wilayahId: petugasLapangan.wilayahId })
      .from(petugasLapangan)
      .where(eq(petugasLapangan.id, id))
      .for('update')
      .limit(1);
    if (!staff) throw new Error('Petugas lapangan tidak ditemukan');

    const [region] = await tx
      .select({ id: wilayah.id, nama: wilayah.nama, isActive: wilayah.isActive })
      .from(wilayah)
      .where(eq(wilayah.id, wilayahId))
      .limit(1);
    if (!region || !region.isActive) throw new Error('Wilayah aktif tidak ditemukan');

    const schedules = await tx
      .select({ wilayahId: pengangkutan.targetWilayahId })
      .from(pengangkutan)
      .where(sql`${pengangkutan.petugasLapanganIds} @> ARRAY[${id}]::uuid[]`);
    if (schedules.some((schedule) => schedule.wilayahId !== wilayahId)) {
      throw new Error(
        'Wilayah petugas tidak dapat diubah karena sudah digunakan pada jadwal wilayah lain.'
      );
    }
    if (staff.wilayahId === wilayahId) return;

    await tx
      .update(petugasLapangan)
      .set({ wilayahId, updatedAt: new Date() })
      .where(eq(petugasLapangan.id, id));
    await withAudit(tx, {
      userId: actorId,
      aksi: 'assign_region',
      entitas: 'petugas_lapangan',
      entitasId: id,
      dataLama: { wilayahId: staff.wilayahId },
      dataBaru: { wilayahId, wilayahNama: region.nama },
    });
  });
}

export async function createFieldStaff(
  input: { nama: string; kontak: string | null; wilayahId: string },
  actorId: string,
  assignedWilayahId?: string
) {
  if (assignedWilayahId && input.wilayahId !== assignedWilayahId) {
    throw new Error('Wilayah berada di luar cakupan tugas.');
  }
  return db.transaction(async (tx) => {
    const [region] = await tx
      .select({ id: wilayah.id })
      .from(wilayah)
      .where(and(eq(wilayah.id, input.wilayahId), eq(wilayah.isActive, true)))
      .limit(1);
    if (!region) throw new Error('Wilayah tidak ditemukan atau tidak aktif');
    const [created] = await tx.insert(petugasLapangan).values(input).returning();
    await withAudit(tx, {
      userId: actorId,
      aksi: 'create',
      entitas: 'petugas_lapangan',
      entitasId: created.id,
      dataBaru: created,
    });
    return created.id;
  });
}

export async function setOperationalAssetActive(
  kind: 'rute' | 'kendaraan' | 'petugas_lapangan',
  id: string,
  aktif: boolean,
  actorId: string,
  assignedWilayahId?: string
) {
  return db.transaction(async (tx) => {
    if (assignedWilayahId && kind === 'rute') {
      const [asset] = await tx
        .select({ id: rute.id })
        .from(rute)
        .where(and(eq(rute.id, id), eq(rute.wilayahId, assignedWilayahId)))
        .limit(1);
      if (!asset) throw new Error('Aset berada di luar cakupan tugas.');
    }
    if (assignedWilayahId && kind === 'kendaraan') {
      const [asset] = await tx
        .select({ id: kendaraan.id })
        .from(kendaraan)
        .where(and(eq(kendaraan.id, id), eq(kendaraan.wilayahId, assignedWilayahId)))
        .limit(1);
      if (!asset) throw new Error('Aset berada di luar cakupan tugas.');
    }
    if (assignedWilayahId && kind === 'petugas_lapangan') {
      const [asset] = await tx
        .select({ id: petugasLapangan.id })
        .from(petugasLapangan)
        .where(and(eq(petugasLapangan.id, id), eq(petugasLapangan.wilayahId, assignedWilayahId)))
        .limit(1);
      if (!asset) throw new Error('Aset berada di luar cakupan tugas.');
    }
    const updated =
      kind === 'rute'
        ? await tx
            .update(rute)
            .set({ aktif, updatedAt: new Date() })
            .where(
              and(
                eq(rute.id, id),
                assignedWilayahId ? eq(rute.wilayahId, assignedWilayahId) : undefined
              )
            )
            .returning({ id: rute.id })
        : kind === 'kendaraan'
          ? await tx
              .update(kendaraan)
              .set({ aktif, updatedAt: new Date() })
              .where(
                and(
                  eq(kendaraan.id, id),
                  assignedWilayahId ? eq(kendaraan.wilayahId, assignedWilayahId) : undefined
                )
              )
              .returning({ id: kendaraan.id })
          : await tx
              .update(petugasLapangan)
              .set({ aktif, updatedAt: new Date() })
              .where(
                and(
                  eq(petugasLapangan.id, id),
                  assignedWilayahId
                    ? eq(petugasLapangan.wilayahId, assignedWilayahId)
                    : undefined
                )
              )
              .returning({ id: petugasLapangan.id });
    if (!updated.length) throw new Error('Aset operasional tidak ditemukan');
    await withAudit(tx, {
      userId: actorId,
      aksi: aktif ? 'activate' : 'deactivate',
      entitas: kind,
      entitasId: id,
      dataBaru: { aktif },
    });
  });
}

export async function createTransportSchedule(
  input: {
    wilayahId: string;
    ruteId: string;
    kendaraanId: string;
    petugasIds: string[];
    tanggalLokal: string;
    frekuensi: string | null;
    catatan: string | null;
  },
  actorId: string,
  assignedWilayahId?: string
) {
  if (assignedWilayahId && input.wilayahId !== assignedWilayahId) {
    throw new Error('Wilayah berada di luar cakupan tugas.');
  }
  const scheduleDate = fromZonedTime(input.tanggalLokal, WIB_TIMEZONE);
  if (!Number.isFinite(scheduleDate.getTime())) throw new Error('Tanggal jadwal tidak valid');

  return db.transaction(async (tx) => {
    const [route] = await tx
      .select({ nama: rute.nama, aktif: rute.aktif, wilayahId: rute.wilayahId })
      .from(rute)
      .where(eq(rute.id, input.ruteId))
      .limit(1)
      .for('update');
    const [vehicle] = await tx
      .select({
        nomorPolisi: kendaraan.nomorPolisi,
        aktif: kendaraan.aktif,
        wilayahId: kendaraan.wilayahId,
      })
      .from(kendaraan)
      .where(eq(kendaraan.id, input.kendaraanId))
      .limit(1)
      .for('update');
    if (!route?.aktif) throw new Error('Rute tidak ditemukan atau tidak aktif');
    if (!vehicle?.aktif) throw new Error('Kendaraan tidak ditemukan atau tidak aktif');
    if (vehicle.wilayahId !== input.wilayahId) {
      throw new Error('Kendaraan tidak terdaftar untuk wilayah jadwal ini.');
    }
    if (route.wilayahId !== input.wilayahId) {
      throw new Error('Rute tidak terdaftar untuk wilayah jadwal ini');
    }

    const [region] = await tx
      .select({ id: wilayah.id })
      .from(wilayah)
      .where(and(eq(wilayah.id, input.wilayahId), eq(wilayah.isActive, true)))
      .limit(1);
    if (!region) throw new Error('Wilayah tidak ditemukan atau tidak aktif');

    if (input.petugasIds.length > 0) {
      const activeStaff = await tx
        .select({ id: petugasLapangan.id })
        .from(petugasLapangan)
        .where(
          and(
            inArray(petugasLapangan.id, input.petugasIds),
            eq(petugasLapangan.aktif, true),
            eq(petugasLapangan.wilayahId, input.wilayahId),
            assignedWilayahId ? eq(petugasLapangan.wilayahId, assignedWilayahId) : undefined
          )
        );
      if (activeStaff.length !== input.petugasIds.length) {
        throw new Error('Satu atau lebih petugas tidak ditemukan atau tidak aktif');
      }
    }

    const nomorJadwal = await generateNomorBerurutan(tx, 'JDL', scheduleDate);
    const [created] = await tx
      .insert(pengangkutan)
      .values({
        nomorJadwal,
        targetWilayahId: input.wilayahId,
        tanggal: scheduleDate,
        rute: route.nama,
        ruteId: input.ruteId,
        kendaraan: vehicle.nomorPolisi,
        kendaraanId: input.kendaraanId,
        petugasIds: [],
        petugasLapanganIds: input.petugasIds,
        frekuensi: input.frekuensi,
        catatan: input.catatan,
        status: PengangkutanStatus.DRAFT,
      })
      .returning();
    await withAudit(tx, {
      userId: actorId,
      aksi: 'create',
      entitas: 'pengangkutan',
      entitasId: created.id,
      dataBaru: created,
    });
    return created.id;
  });
}

export async function publishTransportSchedule(id: string, actorId: string, wilayahId?: string) {
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select({ kendaraanId: pengangkutan.kendaraanId })
      .from(pengangkutan)
      .where(
        and(
          eq(pengangkutan.id, id),
          eq(pengangkutan.status, PengangkutanStatus.DRAFT),
          wilayahId ? eq(pengangkutan.targetWilayahId, wilayahId) : undefined
        )
      )
      .for('update');
    if (!current) throw new Error('Jadwal tidak ditemukan atau sudah dipublikasikan');
    if (current.kendaraanId) {
      const [vehicle] = await tx
        .select({ aktif: kendaraan.aktif })
        .from(kendaraan)
        .where(eq(kendaraan.id, current.kendaraanId))
        .for('update');
      if (!vehicle?.aktif) throw new Error('Kendaraan tidak aktif; jadwal tidak dapat diterbitkan');
    }
    const [updated] = await tx
      .update(pengangkutan)
      .set({ status: PengangkutanStatus.DIPUBLIKASIKAN, updatedAt: new Date() })
      .where(and(eq(pengangkutan.id, id), eq(pengangkutan.status, PengangkutanStatus.DRAFT)))
      .returning();
    if (!updated) throw new Error('Jadwal tidak ditemukan atau sudah dipublikasikan');
    await withAudit(tx, {
      userId: actorId,
      aksi: 'publish',
      entitas: 'pengangkutan',
      entitasId: id,
      dataBaru: { status: updated.status },
    });
  });
}

export async function recordTransportRealization(
  id: string,
  status: PengangkutanRealisasiStatus,
  alasanBatal: string | null,
  actorId: string,
  wilayahId?: string
) {
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select({ status: pengangkutan.status })
      .from(pengangkutan)
      .where(
        and(
          eq(pengangkutan.id, id),
          wilayahId ? eq(pengangkutan.targetWilayahId, wilayahId) : undefined
        )
      )
      .for('update');
    if (!current) throw new Error('Jadwal tidak ditemukan');
    if (
      current.status === PengangkutanStatus.DRAFT ||
      current.status === PengangkutanStatus.DIBATALKAN
    ) {
      throw new Error('Jadwal belum terbit atau sudah dibatalkan');
    }
    const [updated] = await tx
      .update(pengangkutan)
      .set({
        realisasiStatus: status,
        alasanBatal: status === PengangkutanRealisasiStatus.BATAL ? alasanBatal : null,
        status:
          status === PengangkutanRealisasiStatus.SELESAI
            ? PengangkutanStatus.SELESAI
            : status === PengangkutanRealisasiStatus.BATAL
              ? PengangkutanStatus.DIBATALKAN
              : PengangkutanStatus.DIPUBLIKASIKAN,
        updatedAt: new Date(),
      })
      .where(eq(pengangkutan.id, id))
      .returning();
    if (!updated) throw new Error('Jadwal tidak ditemukan');
    await withAudit(tx, {
      userId: actorId,
      aksi: 'record_realization',
      entitas: 'pengangkutan',
      entitasId: id,
      dataBaru: { status, alasanBatal },
    });
  });
}

export async function createOperationalIssue(
  input: {
    pengangkutanId: string | null;
    wilayahId: string;
    judul: string;
    deskripsi: string;
  },
  actorId: string,
  assignedWilayahId?: string
) {
  if (assignedWilayahId && input.wilayahId !== assignedWilayahId) {
    throw new Error('Wilayah berada di luar cakupan tugas.');
  }
  return db.transaction(async (tx) => {
    const [region] = await tx
      .select({ id: wilayah.id })
      .from(wilayah)
      .where(and(eq(wilayah.id, input.wilayahId), eq(wilayah.isActive, true)))
      .limit(1);
    if (!region) throw new Error('Wilayah tidak ditemukan atau tidak aktif');
    if (input.pengangkutanId) {
      const [schedule] = await tx
        .select({ wilayahId: pengangkutan.targetWilayahId })
        .from(pengangkutan)
        .where(eq(pengangkutan.id, input.pengangkutanId))
        .limit(1);
      if (!schedule) throw new Error('Jadwal pengangkutan tidak ditemukan');
      if (schedule.wilayahId !== input.wilayahId) {
        throw new Error('Wilayah kendala harus sama dengan wilayah jadwal');
      }
    }
    const [created] = await tx
      .insert(kendalaOperasional)
      .values({ ...input, dibuatOleh: actorId })
      .returning();
    await withAudit(tx, {
      userId: actorId,
      aksi: 'create',
      entitas: 'kendala_operasional',
      entitasId: created.id,
      dataBaru: created,
    });
    return created.id;
  });
}

export async function updateOperationalIssue(
  id: string,
  status: KendalaOperasionalStatus,
  actorId: string,
  wilayahId?: string
) {
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(kendalaOperasional)
      .set({
        status,
        ditanganiOleh: status === KendalaOperasionalStatus.BUKA ? null : actorId,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(kendalaOperasional.id, id),
          wilayahId ? eq(kendalaOperasional.wilayahId, wilayahId) : undefined
        )
      )
      .returning();
    if (!updated) throw new Error('Kendala tidak ditemukan');
    await withAudit(tx, {
      userId: actorId,
      aksi: 'update_status',
      entitas: 'kendala_operasional',
      entitasId: id,
      dataBaru: { status },
    });
  });
}

export async function createEducationActivity(
  input: {
    judul: string;
    jenis: PenyuluhanJenis;
    tanggalLokal: string;
    lokasi: string | null;
    deskripsi: string | null;
    penanggungJawabId: string | null;
    isPublic: boolean;
  },
  actorId: string
) {
  const activityDate = fromZonedTime(input.tanggalLokal, WIB_TIMEZONE);
  if (!Number.isFinite(activityDate.getTime())) throw new Error('Tanggal kegiatan tidak valid');

  return db.transaction(async (tx) => {
    if (input.penanggungJawabId) {
      const [responsibleUser] = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.id, input.penanggungJawabId), eq(users.isActive, true)))
        .limit(1);
      if (!responsibleUser) throw new Error('Penanggung jawab tidak ditemukan atau tidak aktif');
    }
    const nomorKegiatan = await generateNomorBerurutan(tx, 'KGT', activityDate);
    const [created] = await tx
      .insert(penyuluhan)
      .values({
        nomorKegiatan,
        judul: input.judul,
        jenis: input.jenis,
        tanggal: activityDate,
        lokasi: input.lokasi,
        deskripsi: input.deskripsi,
        penanggungJawabId: input.penanggungJawabId,
        isPublic: input.isPublic,
        status: PenyuluhanStatus.TERJADWAL,
      })
      .returning();
    await withAudit(tx, {
      userId: actorId,
      aksi: 'create',
      entitas: 'penyuluhan',
      entitasId: created.id,
      dataBaru: created,
    });
    return created.id;
  });
}

export async function updateEducationStatus(id: string, status: PenyuluhanStatus, actorId: string) {
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(penyuluhan)
      .set({ status, updatedAt: new Date() })
      .where(eq(penyuluhan.id, id))
      .returning();
    if (!updated) throw new Error('Kegiatan tidak ditemukan');
    await withAudit(tx, {
      userId: actorId,
      aksi: 'update_status',
      entitas: 'penyuluhan',
      entitasId: id,
      dataBaru: { status },
    });
  });
}

export async function addEducationParticipant(
  input: {
    kegiatanId: string;
    pelangganId: string | null;
    nama: string | null;
    kontak: string | null;
  },
  actorId: string
) {
  return db.transaction(async (tx) => {
    let participantName = input.nama?.trim() ?? '';
    if (input.pelangganId) {
      const [customer] = await tx
        .select({ nama: pelanggan.nama })
        .from(pelanggan)
        .where(eq(pelanggan.id, input.pelangganId))
        .limit(1);
      if (!customer) throw new Error('Pelanggan tidak ditemukan');
      participantName = customer.nama;
    }
    if (!participantName) throw new Error('Nama peserta wajib diisi');

    const [created] = await tx
      .insert(kegiatanPeserta)
      .values({
        kegiatanId: input.kegiatanId,
        pelangganId: input.pelangganId,
        nama: participantName,
        kontak: input.kontak,
      })
      .returning();
    await withAudit(tx, {
      userId: actorId,
      aksi: 'add_participant',
      entitas: 'kegiatan_peserta',
      entitasId: created.id,
      dataBaru: { kegiatanId: created.kegiatanId, nama: created.nama },
    });
    return created.id;
  });
}

export async function updateEducationAttendance(id: string, hadir: boolean, actorId: string) {
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(kegiatanPeserta)
      .set({ hadir })
      .where(eq(kegiatanPeserta.id, id))
      .returning();
    if (!updated) throw new Error('Peserta tidak ditemukan');
    await withAudit(tx, {
      userId: actorId,
      aksi: 'update_attendance',
      entitas: 'kegiatan_peserta',
      entitasId: id,
      dataBaru: { hadir },
    });
  });
}
