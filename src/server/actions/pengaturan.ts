'use server';

import { revalidatePath } from 'next/cache';

import { getServerSession } from '@/lib/auth-server';
import { Permission } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import {
  updatePengaturanUmum,
  validatePengaturan,
} from '@/server/services/pengaturan';

export async function updatePengaturanAction(
  _previousState: { error?: string; success?: string },
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PENGATURAN_UBAH)) {
    return { error: 'Tidak berhak mengubah pengaturan sistem.' };
  }

  const parsed = validatePengaturan({
    namaKelurahan: formData.get('namaKelurahan'),
    alamat: formData.get('alamat'),
    kontak: formData.get('kontak'),
    tanggalJatuhTempo: Number(formData.get('tanggalJatuhTempo')),
    dendaAktif: formData.get('dendaAktif') === 'on',
    dendaPerPeriode: formData.get('dendaPerPeriode'),
    dendaMaksimum: formData.get('dendaMaksimum'),
    namaBank: formData.get('namaBank'),
    nomorRekening: formData.get('nomorRekening'),
    namaPemilikRekening: formData.get('namaPemilikRekening'),
    ambangPersetujuanPembatalan: formData.get('ambangPersetujuanPembatalan'),
    penandaTanganNama: formData.get('penandaTanganNama'),
    penandaTanganJabatan: formData.get('penandaTanganJabatan'),
    kopSurat: formData.get('kopSurat'),
  });

  if (!parsed.success) {
    return { error: 'Data pengaturan tidak valid. Periksa kembali seluruh kolom.' };
  }

  try {
    await updatePengaturanUmum(session.user.id, parsed.data);
    revalidatePath('/settings');
    revalidatePath('/tagihan');
    revalidatePath('/dashboard');
    return { success: 'Pengaturan berhasil disimpan dan dicatat dalam audit.' };
  } catch {
    return { error: 'Pengaturan gagal disimpan.' };
  }
}
