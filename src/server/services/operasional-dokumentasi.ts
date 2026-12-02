import 'server-only';

import { randomUUID } from 'node:crypto';

import { and, eq } from 'drizzle-orm';

import { db } from '@/db';
import { pengangkutan, penyuluhan } from '@/db/schema';
import type { StoredDocumentation } from '@/lib/domain';
import {
  getOperationalPhotoExtension,
  hasValidImageSignature,
  validateOperationalPhotoCount,
  validateOperationalPhotoMetadata,
} from '@/lib/operational-photos';
import { getStorage } from '@/lib/storage';
import { withAudit } from '@/server/services/audit';

async function storeFiles(
  files: File[],
  parentId: string,
  existingCount: number,
  uploadedLocations: string[]
): Promise<StoredDocumentation[]> {
  validateOperationalPhotoCount(existingCount, files.length);
  for (const file of files) validateOperationalPhotoMetadata(file.type, file.size);

  const storage = await getStorage();
  const attachments: StoredDocumentation[] = [];
  for (const [index, file] of files.entries()) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!hasValidImageSignature(bytes, file.type)) {
      throw new Error('Isi berkas tidak sesuai dengan format foto yang dipilih.');
    }
    const extension = getOperationalPhotoExtension(file.type);
    if (!extension) throw new Error('Format foto tidak didukung.');
    const attachmentId = randomUUID();
    const location = await storage.put(
      `operasional/${parentId}/${attachmentId}.${extension}`,
      bytes,
      file.type,
      { ttlDays: null }
    );
    uploadedLocations.push(location);
    attachments.push({
      id: attachmentId,
      lokasi: location,
      namaBerkas: `foto-${index + 1}.${extension}`,
      tipeKonten: file.type,
      ukuranByte: file.size,
    });
  }
  return attachments;
}

async function cleanupUploadedFiles(locations: string[]): Promise<void> {
  if (!locations.length) return;
  const storage = await getStorage();
  const results = await Promise.allSettled(locations.map((location) => storage.delete(location)));
  const failures = results.filter((result) => result.status === 'rejected');
  if (failures.length) {
    throw new AggregateError(
      failures.map((failure) => (failure.status === 'rejected' ? failure.reason : undefined)),
      'Gagal membersihkan berkas yang tidak tersimpan.'
    );
  }
}

export async function uploadTransportDocumentation(
  id: string,
  files: File[],
  actorId: string,
  wilayahId?: string
): Promise<void> {
  const uploadedLocations: string[] = [];
  try {
    await db.transaction(async (tx) => {
      const [current] = await tx
        .select({
          dokumentasi: pengangkutan.dokumentasi,
          realisasiStatus: pengangkutan.realisasiStatus,
          targetWilayahId: pengangkutan.targetWilayahId,
        })
        .from(pengangkutan)
        .where(
          and(
            eq(pengangkutan.id, id),
            wilayahId ? eq(pengangkutan.targetWilayahId, wilayahId) : undefined
          )
        )
        .for('update');
      if (!current) {
        throw new Error('Jadwal pengangkutan tidak ditemukan atau di luar cakupan tugas');
      }
      if (!current.realisasiStatus) {
        throw new Error('Catat realisasi sebelum mengunggah dokumentasi.');
      }
      const added = await storeFiles(files, id, current.dokumentasi.length, uploadedLocations);
      await tx
        .update(pengangkutan)
        .set({ dokumentasi: [...current.dokumentasi, ...added], updatedAt: new Date() })
        .where(eq(pengangkutan.id, id));
      await withAudit(tx, {
        userId: actorId,
        aksi: 'upload_documentation',
        entitas: 'pengangkutan',
        entitasId: id,
        dataBaru: { jumlahFoto: added.length },
      });
    });
  } catch (error) {
    try {
      await cleanupUploadedFiles(uploadedLocations);
    } catch (cleanupError) {
      throw new AggregateError(
        [error, cleanupError],
        'Unggah gagal dan berkas sementara belum bersih.'
      );
    }
    throw error;
  }
}

export async function uploadEducationDocumentation(
  id: string,
  files: File[],
  actorId: string,
  _wilayahId?: string
): Promise<void> {
  const uploadedLocations: string[] = [];
  try {
    await db.transaction(async (tx) => {
      const [current] = await tx
        .select({ dokumentasi: penyuluhan.dokumentasi })
        .from(penyuluhan)
        .where(eq(penyuluhan.id, id))
        .for('update');
      if (!current) throw new Error('Kegiatan tidak ditemukan');
      const added = await storeFiles(files, id, current.dokumentasi.length, uploadedLocations);
      await tx
        .update(penyuluhan)
        .set({ dokumentasi: [...current.dokumentasi, ...added], updatedAt: new Date() })
        .where(eq(penyuluhan.id, id));
      await withAudit(tx, {
        userId: actorId,
        aksi: 'upload_documentation',
        entitas: 'penyuluhan',
        entitasId: id,
        dataBaru: { jumlahFoto: added.length },
      });
    });
  } catch (error) {
    try {
      await cleanupUploadedFiles(uploadedLocations);
    } catch (cleanupError) {
      throw new AggregateError(
        [error, cleanupError],
        'Unggah gagal dan berkas sementara belum bersih.'
      );
    }
    throw error;
  }
}

export async function getStoredDocumentation(
  kind: 'pengangkutan' | 'penyuluhan',
  parentId: string,
  fileId: string,
  wilayahId?: string
): Promise<StoredDocumentation | null> {
  const records =
    kind === 'pengangkutan'
      ? await db
          .select({ dokumentasi: pengangkutan.dokumentasi })
          .from(pengangkutan)
          .where(
            and(
              eq(pengangkutan.id, parentId),
              wilayahId ? eq(pengangkutan.targetWilayahId, wilayahId) : undefined
            )
          )
          .limit(1)
      : await db
          .select({ dokumentasi: penyuluhan.dokumentasi })
          .from(penyuluhan)
          .where(eq(penyuluhan.id, parentId))
          .limit(1);
  return records[0]?.dokumentasi.find((item) => item.id === fileId) ?? null;
}
