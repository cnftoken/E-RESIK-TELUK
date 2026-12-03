import {
  BukuKasStatus,
  JobRunStatus,
  KeluhanKategori,
  KeluhanStatus,
  PembayaranMetode,
  PelangganStatus,
  PengangkutanStatus,
  PengangkutanRealisasiStatus,
  KendalaOperasionalStatus,
  PengumumanJenis,
  PenyuluhanJenis,
  PenyuluhanStatus,
  PermintaanPersetujuanStatus,
  PendaftaranWargaStatus,
  SetoranStatus,
  StatusPembayaran,
  StatusLayananPelanggan,
  TagihanStatus,
  TarifStatus,
  TunggakanStatus,
  UserRole,
} from '@/lib/domain';

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.PELINDUNG]: 'Pelindung',
  [UserRole.KETUA]: 'Ketua',
  [UserRole.SEKRETARIS]: 'Sekretaris',
  [UserRole.BENDAHARA]: 'Bendahara',
  [UserRole.SEKSI_IURAN]: 'Seksi Iuran',
  [UserRole.SEKSI_OPERASIONAL]: 'Seksi Operasional',
  [UserRole.SEKSI_PENYULUHAN]: 'Seksi Penyuluhan dan Kesehatan',
  [UserRole.WARGA]: 'Warga',
};

export const KELUHAN_KATEGORI_LABELS: Record<KeluhanKategori, string> = {
  [KeluhanKategori.TAGIHAN_PEMBAYARAN]: 'Tagihan / Pembayaran',
  [KeluhanKategori.PENGANGKUTAN_KEBERSIHAN]: 'Pengangkutan / Kebersihan',
  [KeluhanKategori.UMUM_ADMINISTRASI]: 'Umum / Administrasi',
};

const PELANGGAN_LABELS: Record<string, string> = {
  [PelangganStatus.AKTIF]: 'Aktif',
  [PelangganStatus.NONAKTIF]: 'Nonaktif',
  [PelangganStatus.PINDAH]: 'Pindah',
};

const LAYANAN_LABELS: Record<string, string> = {
  [StatusLayananPelanggan.MENUNGGU_AKTIVASI]: 'Menunggu Aktivasi',
  [StatusLayananPelanggan.DITANGGUHKAN]: 'Ditangguhkan',
};

const TARIF_LABELS: Record<string, string> = {
  [TarifStatus.DRAFT]: 'Draf',
  [TarifStatus.MENUNGGU_PERSETUJUAN]: 'Menunggu Persetujuan',
  [TarifStatus.DISETUJUI]: 'Disetujui',
  [TarifStatus.DITOLAK]: 'Ditolak',
  [TarifStatus.TIDAK_AKTIF]: 'Tidak Aktif',
};

const TAGIHAN_LABELS: Record<string, string> = {
  [TagihanStatus.DRAFT]: 'Draf',
  [TagihanStatus.TERBIT]: 'Terbit',
  [TagihanStatus.SEBAGIAN]: 'Sebagian',
  [TagihanStatus.LUNAS]: 'Lunas',
  [TagihanStatus.DIBATALKAN]: 'Dibatalkan',
};

const PEMBAYARAN_LABELS: Record<string, string> = {
  [PembayaranMetode.TUNAI]: 'Tunai',
  [PembayaranMetode.TRANSFER]: 'Transfer',
  [PembayaranMetode.QRIS]: 'QRIS',
  [PembayaranMetode.EWALLET]: 'E-wallet',
  [PembayaranMetode.LAINNYA]: 'Lainnya',
  [StatusPembayaran.AKTIF]: 'Aktif',
  [StatusPembayaran.DIBATALKAN]: 'Dibatalkan',
};

const TUNGGAKAN_LABELS: Record<string, string> = {
  [TunggakanStatus.TERBUKA]: 'Terbuka',
  [TunggakanStatus.DALAM_PENAGIHAN]: 'Dalam Penagihan',
  [TunggakanStatus.LUNAS]: 'Lunas',
  [TunggakanStatus.DIBATALKAN]: 'Dibatalkan',
};

const SETORAN_LABELS: Record<string, string> = {
  [SetoranStatus.DIAJUKAN]: 'Diajukan',
  [SetoranStatus.DIVERIFIKASI]: 'Diverifikasi',
  [SetoranStatus.SELISIH]: 'Selisih',
};

const BUKU_KAS_LABELS: Record<string, string> = {
  [BukuKasStatus.DRAFT]: 'Draf',
  [BukuKasStatus.DITUTUP]: 'Ditutup',
  [BukuKasStatus.DIBUKA_KEMBALI]: 'Dibuka Kembali',
};

const KELUHAN_LABELS: Record<string, string> = {
  [KeluhanStatus.BARU]: 'Baru',
  [KeluhanStatus.DIPROSES]: 'Diproses',
  [KeluhanStatus.SELESAI]: 'Selesai',
  [KeluhanStatus.DITOLAK]: 'Ditolak',
};

const PENGUMUMAN_LABELS: Record<string, string> = {
  [PengumumanJenis.UMUM]: 'Umum',
  [PengumumanJenis.PENGANGKUTAN]: 'Pengangkutan',
  [PengumumanJenis.PENYULUHAN]: 'Penyuluhan',
  [PengumumanJenis.TAGIHAN]: 'Tagihan',
};

const PENGANGKUTAN_LABELS: Record<string, string> = {
  [PengangkutanStatus.DRAFT]: 'Draf',
  [PengangkutanStatus.DIPUBLIKASIKAN]: 'Dipublikasikan',
  [PengangkutanStatus.SELESAI]: 'Selesai',
  [PengangkutanStatus.DIBATALKAN]: 'Dibatalkan',
  [PengangkutanRealisasiStatus.SEBAGIAN]: 'Sebagian',
  [PengangkutanRealisasiStatus.BATAL]: 'Batal',
  [KendalaOperasionalStatus.BUKA]: 'Buka',
  [KendalaOperasionalStatus.DITANGANI]: 'Ditangani',
};

const PENYULUHAN_JENIS_LABELS: Record<string, string> = {
  [PenyuluhanJenis.SOSIALISASI]: 'Sosialisasi',
  [PenyuluhanJenis.EDUKASI]: 'Edukasi',
  [PenyuluhanJenis.KERJA_BAKTI]: 'Kerja bakti',
  [PenyuluhanJenis.PEMERIKSAAN_KESEHATAN_LINGKUNGAN]: 'Pemeriksaan kesehatan lingkungan',
};

const PENYULUHAN_LABELS: Record<string, string> = {
  [PenyuluhanStatus.DRAFT]: 'Draf',
  [PenyuluhanStatus.TERJADWAL]: 'Terjadwal',
  [PenyuluhanStatus.BERLANGSUNG]: 'Berlangsung',
  [PenyuluhanStatus.SELESAI]: 'Selesai',
  [PenyuluhanStatus.DIBATALKAN]: 'Dibatalkan',
};

const PERMINTAAN_LABELS: Record<string, string> = {
  [PermintaanPersetujuanStatus.MENUNGGU]: 'Menunggu',
  [PermintaanPersetujuanStatus.DISETUJUI]: 'Disetujui',
  [PermintaanPersetujuanStatus.DITOLAK]: 'Ditolak',
};

const JOB_RUN_LABELS: Record<string, string> = {
  [JobRunStatus.BERJALAN]: 'Berjalan',
  [JobRunStatus.SELESAI]: 'Selesai',
  [JobRunStatus.GAGAL]: 'Gagal',
};

const PENDAFTARAN_WARGA_LABELS: Record<string, string> = {
  [PendaftaranWargaStatus.PENDING]: 'Menunggu persetujuan',
  [PendaftaranWargaStatus.APPROVED]: 'Disetujui',
  [PendaftaranWargaStatus.REJECTED]: 'Ditolak',
};

export const STATUS_LABELS: Record<string, string> = Object.assign(
  {},
  PELANGGAN_LABELS,
  LAYANAN_LABELS,
  TARIF_LABELS,
  TAGIHAN_LABELS,
  PEMBAYARAN_LABELS,
  TUNGGAKAN_LABELS,
  SETORAN_LABELS,
  BUKU_KAS_LABELS,
  KELUHAN_LABELS,
  PENGUMUMAN_LABELS,
  PENGANGKUTAN_LABELS,
  PENYULUHAN_JENIS_LABELS,
  PENYULUHAN_LABELS,
  PERMINTAAN_LABELS,
  JOB_RUN_LABELS,
  PENDAFTARAN_WARGA_LABELS
);

export type StatusColor =
  'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'destructive' | 'info';

export const STATUS_COLORS: Record<string, StatusColor> = Object.assign(
  {},
  {
    [PelangganStatus.AKTIF]: 'success',
    [PelangganStatus.NONAKTIF]: 'default',
    [PelangganStatus.PINDAH]: 'warning',
    [StatusLayananPelanggan.MENUNGGU_AKTIVASI]: 'warning',
    [StatusLayananPelanggan.DITANGGUHKAN]: 'warning',
  },
  {
    [TarifStatus.DRAFT]: 'default',
    [TarifStatus.MENUNGGU_PERSETUJUAN]: 'warning',
    [TarifStatus.DISETUJUI]: 'success',
    [TarifStatus.DITOLAK]: 'destructive',
    [TarifStatus.TIDAK_AKTIF]: 'default',
  },
  {
    [TagihanStatus.DRAFT]: 'default',
    [TagihanStatus.TERBIT]: 'info',
    [TagihanStatus.SEBAGIAN]: 'warning',
    [TagihanStatus.LUNAS]: 'success',
    [TagihanStatus.DIBATALKAN]: 'default',
  },
  {
    [StatusPembayaran.AKTIF]: 'success',
    [StatusPembayaran.DIBATALKAN]: 'destructive',
  },
  {
    [TunggakanStatus.TERBUKA]: 'destructive',
    [TunggakanStatus.DALAM_PENAGIHAN]: 'warning',
    [TunggakanStatus.LUNAS]: 'success',
    [TunggakanStatus.DIBATALKAN]: 'default',
  },
  {
    [SetoranStatus.DIAJUKAN]: 'warning',
    [SetoranStatus.DIVERIFIKASI]: 'success',
    [SetoranStatus.SELISIH]: 'destructive',
  },
  {
    [BukuKasStatus.DRAFT]: 'default',
    [BukuKasStatus.DITUTUP]: 'success',
    [BukuKasStatus.DIBUKA_KEMBALI]: 'warning',
  },
  {
    [KeluhanStatus.BARU]: 'info',
    [KeluhanStatus.DIPROSES]: 'warning',
    [KeluhanStatus.SELESAI]: 'success',
    [KeluhanStatus.DITOLAK]: 'destructive',
  },
  {
    [PermintaanPersetujuanStatus.MENUNGGU]: 'warning',
    [PermintaanPersetujuanStatus.DISETUJUI]: 'success',
    [PermintaanPersetujuanStatus.DITOLAK]: 'destructive',
  },
  {
    [JobRunStatus.BERJALAN]: 'info',
    [JobRunStatus.SELESAI]: 'success',
    [JobRunStatus.GAGAL]: 'destructive',
  },
  {
    [PendaftaranWargaStatus.PENDING]: 'warning',
    [PendaftaranWargaStatus.APPROVED]: 'success',
    [PendaftaranWargaStatus.REJECTED]: 'destructive',
  }
);

export function getStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

export function getStatusColor(status: string): StatusColor {
  return STATUS_COLORS[status] ?? 'default';
}

export function getRoleLabel(role: string): string {
  return ROLE_LABELS[role as UserRole] ?? role;
}

export const ENTITY_LABELS: Record<string, string> = {
  user: 'Pengguna',
  user_registration_request: 'Pendaftaran warga',
  wilayah: 'Wilayah',
  kategori: 'Kategori',
  pelanggan: 'Pelanggan',
  tarif: 'Tarif',
  tagihan: 'Tagihan',
  pembayaran: 'Pembayaran',
  tunggakan: 'Tunggakan',
  setoran: 'Setoran',
  kas: 'Buku Kas',
  pengeluaran_keuangan: 'Pengeluaran Keuangan',
  laporan: 'Laporan',
  keluhan: 'Keluhan',
  pengangkutan: 'Pengangkutan',
  penyuluhan: 'Penyuluhan',
  pengumuman: 'Pengumuman',
  audit: 'Audit',
  settings: 'Pengaturan',
};

export function getEntityLabel(entity: string): string {
  return ENTITY_LABELS[entity] ?? entity;
}

export const ACTION_LABELS: Record<string, string> = {
  create: 'Tambah',
  read: 'Lihat',
  update: 'Ubah',
  delete: 'Hapus',
  verify: 'Verifikasi',
  approve: 'Setujui',
  reject: 'Tolak',
  generate: 'Generate',
  cancel: 'Batalkan',
  print: 'Cetak',
  download: 'Unduh',
  export: 'Ekspor',
  import: 'Impor',
  tagih: 'Tagih',
  tutup: 'Tutup',
  buka: 'Buka',
};

export function getActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action;
}
