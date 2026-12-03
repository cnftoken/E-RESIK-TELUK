import 'server-only';

import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { settings } from '@/db/schema';
import { withAudit } from '@/server/services/audit';

const pengaturanSchema = z
  .object({
    namaKelurahan: z.string().trim().min(2).max(150),
    alamat: z.string().trim().max(500),
    kontak: z.string().trim().max(100),
    tanggalJatuhTempo: z.number().int().min(1).max(31),
    dendaAktif: z.boolean(),
    dendaPerPeriode: z.string().regex(/^\d{1,15}$/),
    dendaMaksimum: z.string().regex(/^\d{1,15}$/),
    namaBank: z.string().trim().max(100),
    nomorRekening: z.string().trim().max(50),
    namaPemilikRekening: z.string().trim().max(150),
    ambangPersetujuanPembatalan: z.string().regex(/^\d{1,15}$/),
    penandaTanganNama: z.string().trim().max(150),
    penandaTanganJabatan: z.string().trim().max(100),
    kopSurat: z.string().trim().min(5).max(1000),
  })
  .superRefine((value, context) => {
    if (value.dendaAktif) {
      if (BigInt(value.dendaPerPeriode) <= 0n) {
        context.addIssue({
          code: 'custom',
          path: ['dendaPerPeriode'],
          message: 'Denda per periode harus lebih besar dari nol.',
        });
      }
      if (BigInt(value.dendaMaksimum) < BigInt(value.dendaPerPeriode)) {
        context.addIssue({
          code: 'custom',
          path: ['dendaMaksimum'],
          message: 'Batas maksimum tidak boleh lebih kecil dari denda per periode.',
        });
      }
    }
  });

export type PengaturanUmum = z.infer<typeof pengaturanSchema>;

export const DEFAULT_PENGATURAN: PengaturanUmum = {
  namaKelurahan: 'Kelurahan Teluk',
  alamat: '',
  kontak: '',
  tanggalJatuhTempo: 10,
  dendaAktif: false,
  dendaPerPeriode: '0',
  dendaMaksimum: '0',
  namaBank: '',
  nomorRekening: '',
  namaPemilikRekening: '',
  ambangPersetujuanPembatalan: '500000',
  penandaTanganNama: '',
  penandaTanganJabatan: '',
  kopSurat: 'PEMERINTAH KELURAHAN TELUK',
};

export function parsePengaturan(value: string | null | undefined): PengaturanUmum {
  if (!value) return DEFAULT_PENGATURAN;
  try {
    const parsed: unknown = JSON.parse(value);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return DEFAULT_PENGATURAN;
    }
    const result = pengaturanSchema.safeParse({
      ...DEFAULT_PENGATURAN,
      ...(parsed as Record<string, unknown>),
    });
    return result.success ? result.data : DEFAULT_PENGATURAN;
  } catch {
    return DEFAULT_PENGATURAN;
  }
}

export function validatePengaturan(value: unknown) {
  return pengaturanSchema.safeParse(value);
}

export async function getPengaturanUmum(): Promise<PengaturanUmum> {
  const [row] = await db
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, 'umum'))
    .limit(1);
  if (row) return parsePengaturan(row.value);

  const [legacyHeader] = await db
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, 'kop_surat'))
    .limit(1);
  return { ...DEFAULT_PENGATURAN, kopSurat: legacyHeader?.value ?? DEFAULT_PENGATURAN.kopSurat };
}

export async function updatePengaturanUmum(
  actorId: string,
  changes: Partial<PengaturanUmum>,
  reason: string
): Promise<void> {
  const normalizedReason = reason.trim();
  if (normalizedReason.length < 5 || normalizedReason.length > 500) {
    throw new Error('Alasan perubahan harus berisi 5–500 karakter.');
  }
  await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ value: settings.value })
      .from(settings)
      .where(eq(settings.key, 'umum'))
      .limit(1);
    const previous = current
      ? parsePengaturan(current.value)
      : await (async () => {
          const [legacy] = await tx
            .select({ value: settings.value })
            .from(settings)
            .where(eq(settings.key, 'kop_surat'))
            .limit(1);
          return { ...DEFAULT_PENGATURAN, kopSurat: legacy?.value ?? DEFAULT_PENGATURAN.kopSurat };
        })();
    const parsed = pengaturanSchema.parse({ ...previous, ...changes });

    await tx
      .insert(settings)
      .values({
        key: 'umum',
        value: JSON.stringify(parsed),
        description: 'Pengaturan umum kelurahan dan konfigurasi tagihan',
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: settings.key,
        set: {
          value: JSON.stringify(parsed),
          description: 'Pengaturan umum kelurahan dan konfigurasi tagihan',
          updatedAt: new Date(),
        },
      });

    const auditSnapshot = (value: PengaturanUmum) => ({
      ...value,
      nomorRekening: value.nomorRekening ? `••••${value.nomorRekening.slice(-4)}` : '',
    });

    await withAudit(tx, {
      userId: actorId,
      aksi: 'PENGATURAN_UMUM_UPDATE',
      entitas: 'settings',
      entitasId: 'umum',
      dataLama: auditSnapshot(previous),
      dataBaru: { ...auditSnapshot(parsed), alasanPerubahan: normalizedReason },
    });
  });
}
