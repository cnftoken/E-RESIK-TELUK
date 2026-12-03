'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { getServerSession } from '@/lib/auth-server';
import {
  KendalaOperasionalStatus,
  UserRole,
  PengangkutanRealisasiStatus,
  Permission,
  PenyuluhanJenis,
  PenyuluhanStatus,
} from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import {
  addEducationParticipant,
  assignFieldStaffRegion,
  assignRouteRegion,
  assignVehicleRegion,
  createEducationActivity,
  createFieldStaff,
  createOperationalIssue,
  createRoute,
  createTransportSchedule,
  createVehicle,
  publishTransportSchedule,
  recordTransportRealization,
  setOperationalAssetActive,
  updateEducationAttendance,
  updateEducationStatus,
  updateOperationalIssue,
} from '@/server/services/operasional';
import {
  uploadEducationDocumentation,
  uploadTransportDocumentation,
} from '@/server/services/operasional-dokumentasi';

export interface OperationalActionState {
  error?: string;
  success?: string;
}

const routeSchema = z.object({
  nama: z.string().trim().min(1, 'Nama rute wajib diisi').max(255),
  deskripsi: z.string().trim().max(2000).nullable(),
  wilayahId: z.string().uuid('Pilih wilayah yang valid'),
});

const vehicleSchema = z.object({
  nomorPolisi: z.string().trim().min(1, 'Nomor polisi wajib diisi').max(20),
  jenis: z.string().trim().min(1, 'Jenis kendaraan wajib diisi').max(100),
  kapasitas: z.number().int().positive().nullable(),
  wilayahId: z.string().uuid('Pilih wilayah yang valid'),
});

const staffSchema = z.object({
  nama: z.string().trim().min(1, 'Nama petugas wajib diisi').max(255),
  kontak: z.string().trim().max(50).nullable(),
  wilayahId: z.string().uuid('Pilih wilayah tugas petugas'),
});

const scheduleSchema = z.object({
  wilayahId: z.string().uuid(),
  ruteId: z.string().uuid(),
  kendaraanId: z.string().uuid(),
  petugasIds: z.array(z.string().uuid()).max(50),
  tanggalLokal: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Pilih tanggal dan jam yang valid'),
  frekuensi: z.string().trim().max(80).nullable(),
  catatan: z.string().trim().max(2000).nullable(),
});

const issueSchema = z.object({
  pengangkutanId: z.string().uuid().nullable(),
  wilayahId: z.string().uuid(),
  judul: z.string().trim().min(1, 'Judul kendala wajib diisi').max(255),
  deskripsi: z.string().trim().min(1, 'Deskripsi kendala wajib diisi').max(5000),
});

const activitySchema = z.object({
  judul: z.string().trim().min(1, 'Judul kegiatan wajib diisi').max(255),
  jenis: z.nativeEnum(PenyuluhanJenis),
  tanggalLokal: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Pilih tanggal dan jam yang valid'),
  lokasi: z.string().trim().max(255).nullable(),
  deskripsi: z.string().trim().max(5000).nullable(),
  penanggungJawabId: z.string().uuid().nullable(),
  isPublic: z.boolean(),
});

async function authorize(permission: Permission) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, permission)) return null;
  if (session.user.role === UserRole.SEKSI_OPERASIONAL && !session.user.wilayahId) return null;
  return session.user;
}

function databaseErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    const code = 'code' in error && typeof error.code === 'string' ? error.code : undefined;
    const constraint =
      'constraint' in error && typeof error.constraint === 'string' ? error.constraint : undefined;
    if (code === '23505' && constraint === 'pengangkutan_kendaraan_jadwal_unique') {
      return 'Kendaraan sudah memiliki jadwal pada jam tersebut.';
    }
    if (code === '23505') {
      return 'Nomor atau kode yang dimasukkan sudah digunakan.';
    }
    return error.message;
  }
  throw error;
}

async function finishAction(
  permission: Permission,
  success: string,
  work: (actorId: string, wilayahId?: string) => Promise<unknown>
): Promise<OperationalActionState> {
  const user = await authorize(permission);
  if (!user) return { error: 'Tidak berhak mengakses' };

  try {
    const wilayahId =
      user.role === UserRole.SEKSI_OPERASIONAL ? (user.wilayahId ?? undefined) : undefined;
    await work(user.id, wilayahId);
    revalidatePath('/pengangkutan');
    revalidatePath('/penyuluhan');
    revalidatePath('/portal');
    revalidatePath('/laporan');
    revalidatePath('/dashboard');
    return { success };
  } catch (error) {
    return { error: databaseErrorMessage(error) };
  }
}

export async function createRouteAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const parsed = routeSchema.safeParse({
    nama: formData.get('nama'),
    deskripsi: formData.get('deskripsi') || null,
    wilayahId: formData.get('wilayahId'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Data rute tidak valid' };
  return finishAction(
    Permission.OPERASIONAL_TULIS,
    'Rute berhasil ditambahkan.',
    (actorId, wilayahId) => createRoute(parsed.data, actorId, wilayahId)
  );
}

export async function createVehicleAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const rawCapacity = formData.get('kapasitas');
  const parsed = vehicleSchema.safeParse({
    nomorPolisi: formData.get('nomorPolisi'),
    jenis: formData.get('jenis'),
    kapasitas: rawCapacity ? Number(rawCapacity) : null,
    wilayahId: formData.get('wilayahId'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Data kendaraan tidak valid' };
  }
  return finishAction(
    Permission.OPERASIONAL_TULIS,
    'Kendaraan berhasil ditambahkan.',
    (actorId, wilayahId) => createVehicle(parsed.data, actorId, wilayahId)
  );
}

export async function assignRouteRegionAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const parsed = z
    .object({ id: z.string().uuid(), wilayahId: z.string().uuid() })
    .safeParse({ id: formData.get('id'), wilayahId: formData.get('wilayahId') });
  if (!parsed.success) return { error: 'Data penempatan rute tidak valid.' };

  const session = await getServerSession();
  if (
    !session?.user ||
    session.user.role !== UserRole.KETUA ||
    !userHasPermission(session.user, Permission.OPERASIONAL_TULIS)
  ) {
    return { error: 'Hanya Ketua yang dapat mengubah penempatan wilayah rute.' };
  }
  try {
    await assignRouteRegion(parsed.data.id, parsed.data.wilayahId, session.user.id);
    revalidatePath('/pengangkutan');
    revalidatePath('/laporan');
    return { success: 'Wilayah rute berhasil diperbarui.' };
  } catch (error) {
    return { error: databaseErrorMessage(error) };
  }
}

export async function assignFieldStaffRegionAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const parsed = z
    .object({ id: z.string().uuid(), wilayahId: z.string().uuid() })
    .safeParse({ id: formData.get('id'), wilayahId: formData.get('wilayahId') });
  if (!parsed.success) return { error: 'Data penempatan petugas tidak valid.' };

  const session = await getServerSession();
  if (
    !session?.user ||
    session.user.role !== UserRole.KETUA ||
    !userHasPermission(session.user, Permission.OPERASIONAL_TULIS)
  ) {
    return { error: 'Hanya Ketua yang dapat mengubah penempatan wilayah petugas.' };
  }
  try {
    await assignFieldStaffRegion(parsed.data.id, parsed.data.wilayahId, session.user.id);
    revalidatePath('/pengangkutan');
    revalidatePath('/laporan');
    return { success: 'Wilayah petugas berhasil diperbarui.' };
  } catch (error) {
    return { error: databaseErrorMessage(error) };
  }
}

export async function assignVehicleRegionAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const parsed = z
    .object({ id: z.string().uuid(), wilayahId: z.string().uuid() })
    .safeParse({ id: formData.get('id'), wilayahId: formData.get('wilayahId') });
  if (!parsed.success) return { error: 'Data penempatan kendaraan tidak valid.' };

  const user = await getServerSession();
  if (
    !user?.user ||
    user.user.role !== UserRole.KETUA ||
    !userHasPermission(user.user, Permission.OPERASIONAL_TULIS)
  ) {
    return { error: 'Hanya Ketua yang dapat mengubah penempatan wilayah kendaraan.' };
  }
  try {
    await assignVehicleRegion(parsed.data.id, parsed.data.wilayahId, user.user.id);
    revalidatePath('/pengangkutan');
    revalidatePath('/laporan');
    return { success: 'Wilayah kendaraan berhasil diperbarui.' };
  } catch (error) {
    return { error: databaseErrorMessage(error) };
  }
}

export async function createFieldStaffAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const parsed = staffSchema.safeParse({
    nama: formData.get('nama'),
    kontak: formData.get('kontak') || null,
    wilayahId: formData.get('wilayahId'),
  });
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? 'Data petugas tidak valid' };
  return finishAction(
    Permission.OPERASIONAL_TULIS,
    'Petugas berhasil ditambahkan.',
    (actorId, wilayahId) => createFieldStaff(parsed.data, actorId, wilayahId)
  );
}

export async function setOperationalAssetActiveAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const parsed = z
    .object({
      kind: z.enum(['rute', 'kendaraan', 'petugas_lapangan']),
      id: z.string().uuid(),
      aktif: z.enum(['true', 'false']).transform((value) => value === 'true'),
    })
    .safeParse({
      kind: formData.get('kind'),
      id: formData.get('id'),
      aktif: formData.get('aktif'),
    });
  if (!parsed.success) return { error: 'Data status aset tidak valid' };
  return finishAction(
    Permission.OPERASIONAL_TULIS,
    parsed.data.aktif ? 'Aset diaktifkan.' : 'Aset dinonaktifkan.',
    (actorId, wilayahId) =>
      setOperationalAssetActive(
        parsed.data.kind,
        parsed.data.id,
        parsed.data.aktif,
        actorId,
        wilayahId
      )
  );
}

export async function createScheduleAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const petugasIds = formData.getAll('petugasIds').map(String);
  const parsed = scheduleSchema.safeParse({
    wilayahId: formData.get('wilayahId'),
    ruteId: formData.get('ruteId'),
    kendaraanId: formData.get('kendaraanId'),
    petugasIds: [...new Set(petugasIds)],
    tanggalLokal: formData.get('tanggalLokal'),
    frekuensi: formData.get('frekuensi') || null,
    catatan: formData.get('catatan') || null,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Data jadwal tidak valid' };
  }
  return finishAction(
    Permission.OPERASIONAL_TULIS,
    'Jadwal disimpan sebagai draf.',
    (actorId, wilayahId) => createTransportSchedule(parsed.data, actorId, wilayahId)
  );
}

export async function publishScheduleAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) return { error: 'Jadwal tidak valid' };
  return finishAction(
    Permission.OPERASIONAL_TULIS,
    'Jadwal berhasil dipublikasikan.',
    (actorId, wilayahId) => publishTransportSchedule(id.data, actorId, wilayahId)
  );
}

export async function recordRealizationAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const parsed = z
    .object({
      id: z.string().uuid(),
      status: z.nativeEnum(PengangkutanRealisasiStatus),
      alasanBatal: z.string().trim().max(2000).nullable(),
    })
    .safeParse({
      id: formData.get('id'),
      status: formData.get('status'),
      alasanBatal: formData.get('alasanBatal') || null,
    });
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? 'Data realisasi tidak valid' };
  if (parsed.data.status === PengangkutanRealisasiStatus.BATAL && !parsed.data.alasanBatal) {
    return { error: 'Alasan wajib diisi untuk realisasi batal.' };
  }
  return finishAction(
    Permission.OPERASIONAL_TULIS,
    'Realisasi berhasil dicatat.',
    (actorId, wilayahId) =>
      recordTransportRealization(
        parsed.data.id,
        parsed.data.status,
        parsed.data.alasanBatal,
        actorId,
        wilayahId
      )
  );
}

export async function createIssueAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const parsed = issueSchema.safeParse({
    pengangkutanId: formData.get('pengangkutanId') || null,
    wilayahId: formData.get('wilayahId'),
    judul: formData.get('judul'),
    deskripsi: formData.get('deskripsi'),
  });
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? 'Data kendala tidak valid' };
  return finishAction(
    Permission.OPERASIONAL_TULIS,
    'Kendala berhasil dicatat.',
    (actorId, wilayahId) => createOperationalIssue(parsed.data, actorId, wilayahId)
  );
}

export async function updateIssueAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const parsed = z
    .object({ id: z.string().uuid(), status: z.nativeEnum(KendalaOperasionalStatus) })
    .safeParse({ id: formData.get('id'), status: formData.get('status') });
  if (!parsed.success) return { error: 'Status kendala tidak valid' };
  return finishAction(
    Permission.OPERASIONAL_TULIS,
    'Status kendala berhasil diperbarui.',
    (actorId, wilayahId) =>
      updateOperationalIssue(parsed.data.id, parsed.data.status, actorId, wilayahId)
  );
}

export async function createActivityAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const parsed = activitySchema.safeParse({
    judul: formData.get('judul'),
    jenis: formData.get('jenis'),
    tanggalLokal: formData.get('tanggalLokal'),
    lokasi: formData.get('lokasi') || null,
    deskripsi: formData.get('deskripsi') || null,
    penanggungJawabId: formData.get('penanggungJawabId') || null,
    isPublic: formData.get('isPublic') === 'on',
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Data kegiatan tidak valid' };
  }
  return finishAction(Permission.PENYULUHAN_TULIS, 'Kegiatan berhasil ditambahkan.', (actorId) =>
    createEducationActivity(parsed.data, actorId)
  );
}

export async function updateActivityStatusAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const parsed = z
    .object({ id: z.string().uuid(), status: z.nativeEnum(PenyuluhanStatus) })
    .safeParse({ id: formData.get('id'), status: formData.get('status') });
  if (!parsed.success) return { error: 'Status kegiatan tidak valid' };
  return finishAction(
    Permission.PENYULUHAN_TULIS,
    'Status kegiatan berhasil diperbarui.',
    (actorId) => updateEducationStatus(parsed.data.id, parsed.data.status, actorId)
  );
}

export async function addActivityParticipantAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const parsed = z
    .object({
      kegiatanId: z.string().uuid(),
      pelangganId: z.string().uuid().nullable(),
      nama: z.string().trim().max(255).nullable(),
      kontak: z.string().trim().max(50).nullable(),
    })
    .safeParse({
      kegiatanId: formData.get('kegiatanId'),
      pelangganId: formData.get('pelangganId') || null,
      nama: formData.get('nama') || null,
      kontak: formData.get('kontak') || null,
    });
  if (!parsed.success) return { error: 'Data peserta tidak valid' };
  if (!parsed.data.pelangganId && !parsed.data.nama) {
    return { error: 'Nama peserta non-pelanggan wajib diisi.' };
  }
  return finishAction(Permission.PENYULUHAN_TULIS, 'Peserta berhasil ditambahkan.', (actorId) =>
    addEducationParticipant(parsed.data, actorId)
  );
}

export async function updateAttendanceAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  const parsed = z
    .object({
      id: z.string().uuid(),
      hadir: z.enum(['true', 'false']).transform((value) => value === 'true'),
    })
    .safeParse({ id: formData.get('id'), hadir: formData.get('hadir') });
  if (!parsed.success) return { error: 'Data kehadiran tidak valid' };
  return finishAction(Permission.PENYULUHAN_TULIS, 'Kehadiran berhasil diperbarui.', (actorId) =>
    updateEducationAttendance(parsed.data.id, parsed.data.hadir, actorId)
  );
}

async function uploadDocumentationAction(
  formData: FormData,
  permission: Permission,
  upload: (id: string, files: File[], actorId: string, wilayahId?: string) => Promise<void>,
  success: string
): Promise<OperationalActionState> {
  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) return { error: 'Referensi dokumentasi tidak valid' };
  const values = formData.getAll('photos');
  if (values.some((value) => !(value instanceof File))) {
    return { error: 'Berkas dokumentasi tidak valid' };
  }
  const files = values.filter((value): value is File => value instanceof File);
  return finishAction(permission, success, (actorId, wilayahId) =>
    upload(id.data, files, actorId, wilayahId)
  );
}

export async function uploadTransportDocumentationAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  return uploadDocumentationAction(
    formData,
    Permission.OPERASIONAL_TULIS,
    uploadTransportDocumentation,
    'Foto realisasi berhasil diunggah.'
  );
}

export async function uploadEducationDocumentationAction(
  _previousState: OperationalActionState,
  formData: FormData
): Promise<OperationalActionState> {
  return uploadDocumentationAction(
    formData,
    Permission.PENYULUHAN_TULIS,
    uploadEducationDocumentation,
    'Dokumentasi kegiatan berhasil diunggah.'
  );
}
