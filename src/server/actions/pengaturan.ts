'use server';

import { revalidatePath } from 'next/cache';

import { getServerSession } from '@/lib/auth-server';
import { Permission } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import {
  getPengaturanUmum,
  updatePengaturanUmum,
  validatePengaturan,
  type PengaturanUmum,
} from '@/server/services/pengaturan';

export async function updatePengaturanAction(
  _previousState: { error?: string; success?: string },
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const session = await getServerSession();
  if (!session?.user) return { error: 'Tidak berhak mengubah pengaturan sistem.' };

  const fullAccess = userHasPermission(session.user, Permission.PENGATURAN_UBAH);
  const canEditAdministrative =
    fullAccess || userHasPermission(session.user, Permission.PENGATURAN_ADMIN_UBAH);
  const canEditFinancial =
    fullAccess || userHasPermission(session.user, Permission.PENGATURAN_KEUANGAN_UBAH);

  if (!canEditAdministrative && !canEditFinancial) {
    return { error: 'Tidak berhak mengubah pengaturan sistem.' };
  }

  const reasonValue = formData.get('alasanPerubahan');
  const reason = typeof reasonValue === 'string' ? reasonValue.trim() : '';
  if (reason.length < 5 || reason.length > 500) {
    return { error: 'Alasan perubahan wajib diisi (5–500 karakter).' };
  }

  const changes: Partial<PengaturanUmum> = {};
  if (canEditAdministrative) {
    Object.assign(changes, {
      namaKelurahan: String(formData.get('namaKelurahan') ?? ''),
      alamat: String(formData.get('alamat') ?? ''),
      kontak: String(formData.get('kontak') ?? ''),
      kopSurat: String(formData.get('kopSurat') ?? ''),
      penandaTanganNama: String(formData.get('penandaTanganNama') ?? ''),
      penandaTanganJabatan: String(formData.get('penandaTanganJabatan') ?? ''),
    });
  }
  if (canEditFinancial) {
    Object.assign(changes, {
      tanggalJatuhTempo: Number(formData.get('tanggalJatuhTempo')),
      dendaAktif: formData.get('dendaAktif') === 'on',
      dendaPerPeriode: String(formData.get('dendaPerPeriode') ?? ''),
      dendaMaksimum: String(formData.get('dendaMaksimum') ?? ''),
      namaBank: String(formData.get('namaBank') ?? ''),
      nomorRekening: String(formData.get('nomorRekening') ?? ''),
      namaPemilikRekening: String(formData.get('namaPemilikRekening') ?? ''),
      ambangPersetujuanPembatalan: String(formData.get('ambangPersetujuanPembatalan') ?? ''),
    });
  }

  try {
    const current = await getPengaturanUmum();
    const parsed = validatePengaturan({ ...current, ...changes });
    if (!parsed.success) {
      return { error: 'Data pengaturan tidak valid. Periksa kembali kolom yang dapat Anda ubah.' };
    }

    await updatePengaturanUmum(session.user.id, changes, reason);
    revalidatePath('/settings');
    revalidatePath('/tagihan');
    revalidatePath('/dashboard');
    return { success: 'Pengaturan berhasil disimpan dan dicatat dalam audit.' };
  } catch {
    return { error: 'Pengaturan gagal disimpan.' };
  }
}
