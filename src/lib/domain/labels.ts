export const STATUS_LABELS: Record<string, string> = {
  // User roles
  super_admin: 'Super Admin',
  admin: 'Admin',
  petugas: 'Petugas',
  warga: 'Warga',

  // Pelanggan status
  aktif: 'Aktif',
  nonaktif: 'Nonaktif',
  menunggu_verifikasi: 'Menunggu Verifikasi',

  // Tarif status
  draft: 'Draft',
  menunggu_persetujuan: 'Menunggu Persetujuan',
  disetujui: 'Disetujui',
  ditolak: 'Ditolak',
  tidak_aktif: 'Tidak Aktif',

  // Tagihan status
  draft: 'Draf',
  terbit: 'Terbit',
  sebagian: 'Sebagian',
  lunas: 'Lunas',
  dibatalkan: 'Dibatalkan',

  // Pembayaran metode
  tunai: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',

  // Tunggakan status
  terbuka: 'Terbuka',
  dalam_penagihan: 'Dalam Penagihan',
  tunggakan_lunas: 'Lunas',
  dibatalakan: 'Dibatalkan',

  // Setoran status
  menunggu: 'Menunggu',
  diterima: 'Diterima',
  setoran_ditolak: 'Ditolak',

  // Buku kas status
  kas_draft: 'Draft',
  ditutup: 'Ditutup',
  dibuka_kembali: 'Dibuka Kembali',

  // Keluhan status
  baru: 'Baru',
  diproses: 'Diproses',
  selesai: 'Selesai',
  keluhan_ditolak: 'Ditolak',

  // Pengumuman jenis
  umum: 'Umum',
  pengangkutan: 'Pengangkutan',
  penyuluhan: 'Penyuluhan',
  pengumuman_tagihan: 'Tagihan',

  // Pengangkutan status
  dipublikasikan: 'Dipublikasikan',

  // Penyuluhan status
  terjadwal: 'Terjadwal',
};

export const STATUS_COLORS: Record<
  string,
  'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'destructive' | 'info'
> = {
  // User roles
  super_admin: 'destructive',
  admin: 'primary',
  petugas: 'info',
  warga: 'secondary',

  // Pelanggan status
  aktif: 'success',
  nonaktif: 'default',
  menunggu_verifikasi: 'warning',

  // Tarif status
  draft: 'default',
  menunggu_persetujuan: 'warning',
  disetujui: 'success',
  ditolak: 'destructive',
  tidak_aktif: 'default',

  // Tagihan status
  belum_bayar: 'destructive',
  sebagian: 'warning',
  lunas: 'success',
  dibatalkan: 'default',

  // Tunggakan status
  terbuka: 'destructive',
  dalam_penagihan: 'warning',
  tunggakan_lunas: 'success',
  dibatalakan: 'default',

  // Setoran status
  menunggu: 'warning',
  diterima: 'success',
  setoran_ditolak: 'destructive',

  // Buku kas status
  kas_draft: 'default',
  ditutup: 'success',
  dibuka_kembali: 'warning',

  // Keluhan status
  baru: 'info',
  diproses: 'warning',
  selesai: 'success',
  keluhan_ditolak: 'destructive',

  // Pengumuman jenis
  umum: 'info',
  pengangkutan: 'primary',
  penyuluhan: 'secondary',
  pengumuman_tagihan: 'warning',
};

export function getStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

export function getStatusColor(
  status: string
): 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'destructive' | 'info' {
  return STATUS_COLORS[status] ?? 'default';
}

export const ENTITY_LABELS: Record<string, string> = {
  user: 'Pengguna',
  wilayah: 'Wilayah',
  kategori: 'Kategori',
  pelanggan: 'Pelanggan',
  tarif: 'Tarif',
  tagihan: 'Tagihan',
  pembayaran: 'Pembayaran',
  tunggakan: 'Tunggakan',
  setoran: 'Setoran',
  kas: 'Buku Kas',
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
