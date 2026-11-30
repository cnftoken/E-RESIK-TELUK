export enum UserRole {
  SUPER_ADMIN = 'super_admin',
  ADMIN = 'admin',
  PETUGAS = 'petugas',
  WARGA = 'warga',
}

export enum PelangganStatus {
  AKTIF = 'aktif',
  NONAKTIF = 'nonaktif',
  MENUNGGU_VERIFIKASI = 'menunggu_verifikasi',
}

export enum TarifStatus {
  DRAFT = 'draft',
  MENUNGGU_PERSETUJUAN = 'menunggu_persetujuan',
  DISETUJUI = 'disetujui',
  DITOLAK = 'ditolak',
  TIDAK_AKTIF = 'tidak_aktif',
}

export enum TagihanStatus {
  DRAFT = 'draft',
  TERBIT = 'terbit',
  SEBAGIAN = 'sebagian',
  LUNAS = 'lunas',
  DIBATALKAN = 'dibatalkan',
}

export enum PembayaranMetode {
  TUNAI = 'tunai',
  TRANSFER = 'transfer',
  QRIS = 'qris',
  EWALLET = 'ewallet',
  LAINNYA = 'lainnya',
}

export enum StatusPembayaran {
  AKTIF = 'aktif',
  DIBATALKAN = 'dibatalkan',
}

export enum TunggakanStatus {
  TERBUKA = 'terbuka',
  DALAM_PENAGIHAN = 'dalam_penagihan',
  LUNAS = 'lunas',
  DIBATALKAN = 'dibatalakan',
}

export enum SetoranStatus {
  MENUNGGU = 'menunggu',
  DITERIMA = 'diterima',
  SELISIH = 'selisih',
  DITOLAK = 'ditolak',
}

export enum BukuKasStatus {
  DRAFT = 'draft',
  DITUTUP = 'ditutup',
  DIBUKA_KEMBALI = 'dibuka_kembali',
}

export enum KeluhanStatus {
  BARU = 'baru',
  DIPROSES = 'diproses',
  SELESAI = 'selesai',
  DITOLAK = 'ditolak',
}

export enum PengumumanJenis {
  UMUM = 'umum',
  PENGANGKUTAN = 'pengangkutan',
  PENYULUHAN = 'penyuluhan',
  TAGIHAN = 'tagihan',
}

export enum PengangkutanStatus {
  DRAFT = 'draft',
  DIPUBLIKASIKAN = 'dipublikasikan',
  SELESAI = 'selesai',
  DIBATALKAN = 'dibatalakan',
}

export enum PenyuluhanStatus {
  DRAFT = 'draft',
  TERJADWAL = 'terjadwal',
  SELESAI = 'selesai',
  DIBATALKAN = 'dibatalakan',
}

export enum Permission {
  // User management
  USER_CREATE = 'user:create',
  USER_READ = 'user:read',
  USER_UPDATE = 'user:update',
  USER_DELETE = 'user:delete',

  // Wilayah & Kategori
  WILAYAH_CREATE = 'wilayah:create',
  WILAYAH_READ = 'wilayah:read',
  WILAYAH_UPDATE = 'wilayah:update',
  WILAYAH_DELETE = 'wilayah:delete',

  KATEGORI_CREATE = 'kategori:create',
  KATEGORI_READ = 'kategori:read',
  KATEGORI_UPDATE = 'kategori:update',
  KATEGORI_DELETE = 'kategori:delete',

  // Pelanggan
  PELANGGAN_CREATE = 'pelanggan:create',
  PELANGGAN_READ = 'pelanggan:read',
  PELANGGAN_UPDATE = 'pelanggan:update',
  PELANGGAN_DELETE = 'pelanggan:delete',
  PELANGGAN_VERIFY = 'pelanggan:verify',

  // Tarif
  TARIF_CREATE = 'tarif:create',
  TARIF_READ = 'tarif:read',
  TARIF_UPDATE = 'tarif:update',
  TARIF_DELETE = 'tarif:delete',
  TARIF_APPROVE = 'tarif:approve',

  // Tagihan
  TAGIHAN_CREATE = 'tagihan:create',
  TAGIHAN_READ = 'tagihan:read',
  TAGIHAN_UPDATE = 'tagihan:update',
  TAGIHAN_DELETE = 'tagihan:delete',
  TAGIHAN_GENERATE = 'tagihan:generate',

  // Pembayaran
  PEMBAYARAN_CREATE = 'pembayaran:create',
  PEMBAYARAN_READ = 'pembayaran:read',
  PEMBAYARAN_CANCEL = 'pembayaran:cancel',
  PEMBAYARAN_KUITANSI = 'pembayaran:kuitansi',

  // Tunggakan
  TUNGGAKAN_READ = 'tunggakan:read',
  TUNGGAKAN_TAGIH = 'tunggakan:tagih',
  TUNGGAKAN_UPDATE = 'tunggakan:update',

  // Setoran & Kas
  SETORAN_CREATE = 'setoran:create',
  SETORAN_READ = 'setoran:read',
  SETORAN_VERIFY = 'setoran:verify',
  KAS_READ = 'kas:read',
  KAS_TUTUP = 'kas:tutup',

  // Laporan
  LAPORAN_READ = 'laporan:read',
  LAPORAN_EXPORT = 'laporan:export',

  // Portal Warga
  PORTAL_TAGIHAN_READ = 'portal:tagihan:read',
  PORTAL_RIWAYAT_READ = 'portal:riwayat:read',
  PORTAL_KUITANSI_DOWNLOAD = 'portal:kuitansi:download',
  PORTAL_KELUHAN_CREATE = 'portal:keluhan:create',
  PORTAL_JADWAL_READ = 'portal:jadwal:read',

  // Operasional
  PENGANGKUTAN_CREATE = 'pengangkutan:create',
  PENGANGKUTAN_READ = 'pengangkutan:read',
  PENGANGKUTAN_UPDATE = 'pengangkutan:update',
  PENGANGKUTAN_DELETE = 'pengangkutan:delete',

  PENYULUHAN_CREATE = 'penyuluhan:create',
  PENYULUHAN_READ = 'penyuluhan:read',
  PENYULUHAN_UPDATE = 'penyuluhan:update',
  PENYULUHAN_DELETE = 'penyuluhan:delete',

  // Pengumuman
  PENGUMUMAN_CREATE = 'pengumuman:create',
  PENGUMUMAN_READ = 'pengumuman:read',
  PENGUMUMAN_UPDATE = 'pengumuman:update',
  PENGUMUMAN_DELETE = 'pengumuman:delete',

  // Audit
  AUDIT_READ = 'audit:read',

  // Settings
  SETTINGS_READ = 'settings:read',
  SETTINGS_UPDATE = 'settings:update',
}

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.SUPER_ADMIN]: Object.values(Permission),
  [UserRole.ADMIN]: [
    Permission.USER_CREATE,
    Permission.USER_READ,
    Permission.USER_UPDATE,
    Permission.WILAYAH_CREATE,
    Permission.WILAYAH_READ,
    Permission.WILAYAH_UPDATE,
    Permission.KATEGORI_CREATE,
    Permission.KATEGORI_READ,
    Permission.KATEGORI_UPDATE,
    Permission.PELANGGAN_CREATE,
    Permission.PELANGGAN_READ,
    Permission.PELANGGAN_UPDATE,
    Permission.PELANGGAN_VERIFY,
    Permission.TARIF_CREATE,
    Permission.TARIF_READ,
    Permission.TARIF_UPDATE,
    Permission.TARIF_APPROVE,
    Permission.TAGIHAN_CREATE,
    Permission.TAGIHAN_READ,
    Permission.TAGIHAN_UPDATE,
    Permission.TAGIHAN_GENERATE,
    Permission.PEMBAYARAN_CREATE,
    Permission.PEMBAYARAN_READ,
    Permission.PEMBAYARAN_CANCEL,
    Permission.PEMBAYARAN_KUITANSI,
    Permission.TUNGGAKAN_READ,
    Permission.TUNGGAKAN_TAGIH,
    Permission.SETORAN_CREATE,
    Permission.SETORAN_READ,
    Permission.SETORAN_VERIFY,
    Permission.KAS_READ,
    Permission.KAS_TUTUP,
    Permission.LAPORAN_READ,
    Permission.LAPORAN_EXPORT,
    Permission.PENGANGKUTAN_CREATE,
    Permission.PENGANGKUTAN_READ,
    Permission.PENGANGKUTAN_UPDATE,
    Permission.PENYULUHAN_CREATE,
    Permission.PENYULUHAN_READ,
    Permission.PENYULUHAN_UPDATE,
    Permission.PENGUMUMAN_CREATE,
    Permission.PENGUMUMAN_READ,
    Permission.PENGUMUMAN_UPDATE,
    Permission.AUDIT_READ,
    Permission.SETTINGS_READ,
    Permission.SETTINGS_UPDATE,
  ],
  [UserRole.PETUGAS]: [
    Permission.WILAYAH_READ,
    Permission.KATEGORI_READ,
    Permission.PELANGGAN_READ,
    Permission.TARIF_READ,
    Permission.TAGIHAN_READ,
    Permission.PEMBAYARAN_CREATE,
    Permission.PEMBAYARAN_READ,
    Permission.PEMBAYARAN_KUITANSI,
    Permission.TUNGGAKAN_READ,
    Permission.TUNGGAKAN_TAGIH,
    Permission.SETORAN_CREATE,
    Permission.SETORAN_READ,
    Permission.PORTAL_JADWAL_READ,
    Permission.PENGANGKUTAN_READ,
    Permission.PENGANGKUTAN_UPDATE,
    Permission.PENYULUHAN_READ,
    Permission.PENGUMUMAN_READ,
  ],
  [UserRole.WARGA]: [
    Permission.PORTAL_TAGIHAN_READ,
    Permission.PORTAL_RIWAYAT_READ,
    Permission.PORTAL_KUITANSI_DOWNLOAD,
    Permission.PORTAL_KELUHAN_CREATE,
    Permission.PORTAL_JADWAL_READ,
    Permission.PENGUMUMAN_READ,
  ],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  if (!Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, role)) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function getPermissions(role: UserRole): Permission[] {
  if (!Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, role)) return [];
  return [...ROLE_PERMISSIONS[role]];
}
