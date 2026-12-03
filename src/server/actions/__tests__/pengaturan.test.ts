import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import {
  DEFAULT_PENGATURAN,
  getPengaturanUmum,
  updatePengaturanUmum,
  validatePengaturan,
} from '@/server/services/pengaturan';

import { updatePengaturanAction } from '../pengaturan';

vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/server/services/pengaturan', () => ({
  DEFAULT_PENGATURAN: {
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
  },
  getPengaturanUmum: vi.fn(),
  updatePengaturanUmum: vi.fn(),
  validatePengaturan: vi.fn(),
}));

const sessionMock = vi.mocked(getServerSession);
const getSettingsMock = vi.mocked(getPengaturanUmum);
const updateSettingsMock = vi.mocked(updatePengaturanUmum);
const validateSettingsMock = vi.mocked(validatePengaturan);

function formData(values: Record<string, string> = {}): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  getSettingsMock.mockResolvedValue(DEFAULT_PENGATURAN);
  validateSettingsMock.mockReturnValue({
    success: true,
    data: DEFAULT_PENGATURAN,
  });
});

describe('updatePengaturanAction role boundaries', () => {
  it('Sekretaris hanya dapat mengubah kelompok administratif meski mengirim field keuangan', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'sekretaris-id', role: 'sekretaris' },
    } as Awaited<ReturnType<typeof getServerSession>>);

    await updatePengaturanAction(
      {},
      formData({
        alasanPerubahan: 'Penyesuaian data administrasi hasil rapat.',
        namaKelurahan: 'Kelurahan Baru',
        alamat: 'Jalan Administrasi',
        tanggalJatuhTempo: '20',
        namaBank: 'Bank Tidak Boleh Diubah',
        ambangPersetujuanPembatalan: '1',
      })
    );

    expect(updateSettingsMock).toHaveBeenCalledWith(
      'sekretaris-id',
      {
        namaKelurahan: 'Kelurahan Baru',
        alamat: 'Jalan Administrasi',
        kontak: '',
        kopSurat: '',
        penandaTanganNama: '',
        penandaTanganJabatan: '',
      },
      'Penyesuaian data administrasi hasil rapat.'
    );
  });

  it('Bendahara hanya dapat mengubah kelompok keuangan meski mengirim field administratif', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'bendahara-id', role: 'bendahara' },
    } as Awaited<ReturnType<typeof getServerSession>>);

    await updatePengaturanAction(
      {},
      formData({
        alasanPerubahan: 'Penyesuaian kebijakan keuangan organisasi.',
        namaKelurahan: 'Nama Tidak Boleh Diubah',
        tanggalJatuhTempo: '15',
        dendaAktif: 'on',
        dendaPerPeriode: '1000',
        dendaMaksimum: '5000',
        namaBank: 'Bank Organisasi',
        nomorRekening: '1234567890',
        namaPemilikRekening: 'Organisasi',
        ambangPersetujuanPembatalan: '750000',
      })
    );

    expect(updateSettingsMock).toHaveBeenCalledWith(
      'bendahara-id',
      {
        tanggalJatuhTempo: 15,
        dendaAktif: true,
        dendaPerPeriode: '1000',
        dendaMaksimum: '5000',
        namaBank: 'Bank Organisasi',
        nomorRekening: '1234567890',
        namaPemilikRekening: 'Organisasi',
        ambangPersetujuanPembatalan: '750000',
      },
      'Penyesuaian kebijakan keuangan organisasi.'
    );
  });

  it('Ketua dapat mengubah seluruh kelompok pengaturan', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'ketua-id', role: 'ketua' },
    } as Awaited<ReturnType<typeof getServerSession>>);

    await updatePengaturanAction(
      {},
      formData({
        alasanPerubahan: 'Perubahan pengaturan sesuai keputusan pengurus.',
        namaKelurahan: 'Kelurahan Baru',
        alamat: 'Jalan Baru',
        kontak: '08123456789',
        kopSurat: 'KOP SURAT BARU',
        penandaTanganNama: 'Nama Ketua',
        penandaTanganJabatan: 'Ketua',
        tanggalJatuhTempo: '18',
        dendaAktif: 'on',
        dendaPerPeriode: '2000',
        dendaMaksimum: '10000',
        namaBank: 'Bank Organisasi',
        nomorRekening: '1234567890',
        namaPemilikRekening: 'Organisasi',
        ambangPersetujuanPembatalan: '750000',
      })
    );

    expect(updateSettingsMock).toHaveBeenCalledWith(
      'ketua-id',
      expect.objectContaining({
        namaKelurahan: 'Kelurahan Baru',
        tanggalJatuhTempo: 18,
        namaBank: 'Bank Organisasi',
      }),
      'Perubahan pengaturan sesuai keputusan pengurus.'
    );
  });

  it('menolak perubahan tanpa alasan yang valid', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'ketua-id', role: 'ketua' },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const result = await updatePengaturanAction({}, formData({ namaKelurahan: 'Nama Baru' }));

    expect(result.error).toContain('Alasan perubahan wajib diisi');
    expect(updateSettingsMock).not.toHaveBeenCalled();
  });

  it('menolak role tanpa permission pengaturan', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'warga-id', role: 'warga' },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const result = await updatePengaturanAction(
      {},
      formData({ alasanPerubahan: 'Perubahan tidak sah.', namaKelurahan: 'Tidak Sah' })
    );

    expect(result.error).toBeTruthy();
    expect(updateSettingsMock).not.toHaveBeenCalled();
  });
});
