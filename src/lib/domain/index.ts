export enum UserRole {
  PELINDUNG = 'pelindung',
  KETUA = 'ketua',
  SEKRETARIS = 'sekretaris',
  BENDAHARA = 'bendahara',
  SEKSI_IURAN = 'seksi_iuran',
  SEKSI_OPERASIONAL = 'seksi_operasional',
  SEKSI_PENYULUHAN = 'seksi_penyuluhan',
  WARGA = 'warga',
}

export const BATAS_PERSETUJUAN_PENGELUARAN = 100_000n;

export enum PendaftaranWargaStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

export enum PelangganStatus {
  AKTIF = 'aktif',
  NONAKTIF = 'nonaktif',
  PINDAH = 'pindah',
}

export enum StatusLayananPelanggan {
  MENUNGGU_AKTIVASI = 'menunggu_aktivasi',
  AKTIF = 'aktif',
  DITANGGUHKAN = 'ditangguhkan',
  NONAKTIF = 'nonaktif',
  PINDAH = 'pindah',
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
  DIBATALKAN = 'dibatalkan',
}

export enum SetoranStatus {
  DIAJUKAN = 'diajukan',
  DIVERIFIKASI = 'diverifikasi',
  SELISIH = 'selisih',
}

export enum BukuKasStatus {
  DRAFT = 'draft',
  DITUTUP = 'ditutup',
  DIBUKA_KEMBALI = 'dibuka_kembali',
}

export enum KeluhanKategori {
  TAGIHAN_PEMBAYARAN = 'tagihan_pembayaran',
  PENGANGKUTAN_KEBERSIHAN = 'pengangkutan_kebersihan',
  UMUM_ADMINISTRASI = 'umum_administrasi',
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
  DIBATALKAN = 'dibatalkan',
}

export enum PengangkutanRealisasiStatus {
  SELESAI = 'selesai',
  SEBAGIAN = 'sebagian',
  BATAL = 'batal',
}

export enum KendalaOperasionalStatus {
  BUKA = 'buka',
  DITANGANI = 'ditangani',
  SELESAI = 'selesai',
}

export enum PenyuluhanJenis {
  SOSIALISASI = 'sosialisasi',
  EDUKASI = 'edukasi',
  KERJA_BAKTI = 'kerja_bakti',
  PEMERIKSAAN_KESEHATAN_LINGKUNGAN = 'pemeriksaan_kesehatan_lingkungan',
}

export enum PenyuluhanStatus {
  DRAFT = 'draft',
  TERJADWAL = 'terjadwal',
  BERLANGSUNG = 'berlangsung',
  SELESAI = 'selesai',
  DIBATALKAN = 'dibatalkan',
}

export interface StoredDocumentation {
  id: string;
  lokasi: string;
  namaBerkas: string;
  tipeKonten: string;
  ukuranByte: number;
}

export enum PermintaanPersetujuanStatus {
  MENUNGGU = 'menunggu',
  DISETUJUI = 'disetujui',
  DITOLAK = 'ditolak',
}

export enum JobRunStatus {
  BERJALAN = 'berjalan',
  SELESAI = 'selesai',
  GAGAL = 'gagal',
}

export enum Permission {
  PELANGGAN_BACA = 'pelanggan.baca',
  PELANGGAN_UBAH = 'pelanggan.ubah',
  PELANGGAN_HAPUS = 'pelanggan.hapus',
  WILAYAH_KELOLA = 'wilayah.kelola',
  TARIFF_BACA = 'tarif.baca',
  TARIFF_USUL = 'tarif.usul',
  TARIFF_SETUJUI = 'tarif.setujui',
  TAGIHAN_BACA = 'tagihan.baca',
  TAGIHAN_GENERATE = 'tagihan.generate',
  TAGIHAN_TERBITKAN = 'tagihan.terbitkan',
  TAGIHAN_BATALKAN = 'tagihan.batalkan',
  TAGIHAN_AJUKAN_BATAL = 'tagihan.ajukan_batal',
  TAGIHAN_SETUJUI_BATAL = 'tagihan.setujui_batal',
  PEMBAYARAN_BACA = 'pembayaran.baca',
  PEMBAYARAN_CATAT = 'pembayaran.catat',
  TUNGGAKAN_BATALKAN = 'tunggakan.batalkan',
  PEMBAYARAN_AJUKAN_BATAL = 'pembayaran.ajukan_batal',
  PEMBAYARAN_SETUJUI_BATAL = 'pembayaran.setujui_batal',
  TUNGGAKAN_BACA = 'tunggakan.baca',
  TUNGGAKAN_PROSES = 'tunggakan.proses',
  SETORAN_BACA = 'setoran.baca',
  SETORAN_AJUHKAN = 'setoran.ajukan',
  SETORAN_VERIFIKASI = 'setoran.verifikasi',
  KAS_TULIS = 'kas.tulis',
  KAS_BACA = 'kas.baca',
  KEUANGAN_BACA = 'keuangan.baca',
  KEUANGAN_DETAIL_BACA = 'keuangan.detail.baca',
  PERSETUJUAN_BACA = 'persetujuan.baca',
  PENGELUARAN_SETUJUI = 'pengeluaran.setujui',
  KEUANGAN_TULIS = 'keuangan.tulis',
  PERIODE_TUTUP = 'periode.tutup',
  PERIODE_BUKA = 'periode.buka',
  OPERASIONAL_TULIS = 'operasional.tulis',
  PENYULUHAN_TULIS = 'penyuluhan.tulis',
  KELUAHAN_PROSES = 'keluhan.proses',
  KELUHAN_UMUM_PROSES = 'keluhan.umum.proses',
  KELUHAN_IURAN_PROSES = 'keluhan.iuran.proses',
  KELUHAN_OPERASIONAL_PROSES = 'keluhan.operasional.proses',
  PENGUMUMAN_TULIS = 'pengumuman.tulis',
  LAPORAN_BACA = 'laporan.baca',
  LAPORAN_AJUKAN_PENGESAHAN = 'laporan.ajukan_pengesahan',
  LAPORAN_PENGESAHKAN = 'laporan.pengesahkan',
  PENGGUNA_KELOLA = 'pengguna.kelola',
  PENGATURAN_UBAH = 'pengaturan.ubah',
  PENGATURAN_ADMIN_UBAH = 'pengaturan.admin.ubah',
  PENGATURAN_KEUANGAN_UBAH = 'pengaturan.keuangan.ubah',
  AUDIT_BACA = 'audit.baca',
  AUDIT_EKSPOR = 'audit.ekspor',
  DASHBOARD_BACA = 'dashboard.baca',
}

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.PELINDUNG]: [
    Permission.DASHBOARD_BACA,
    Permission.PELANGGAN_BACA,
    Permission.TARIFF_BACA,
    Permission.PEMBAYARAN_BACA,
    Permission.TAGIHAN_BACA,
    Permission.TUNGGAKAN_BACA,
    Permission.SETORAN_BACA,
    Permission.KAS_BACA,
    Permission.LAPORAN_BACA,
    Permission.AUDIT_BACA,
  ],
  [UserRole.KETUA]: [
    Permission.DASHBOARD_BACA,
    Permission.PELANGGAN_BACA,
    Permission.PELANGGAN_UBAH,
    Permission.TARIFF_BACA,
    Permission.TARIFF_USUL,
    Permission.TARIFF_SETUJUI,
    Permission.PEMBAYARAN_BACA,
    Permission.PEMBAYARAN_CATAT,
    Permission.TAGIHAN_BACA,
    Permission.TAGIHAN_GENERATE,
    Permission.TAGIHAN_TERBITKAN,
    Permission.TAGIHAN_SETUJUI_BATAL,
    Permission.TUNGGAKAN_BACA,
    Permission.SETORAN_BACA,
    Permission.TUNGGAKAN_BATALKAN,
    Permission.TUNGGAKAN_PROSES,
    Permission.SETORAN_AJUHKAN,
    Permission.SETORAN_VERIFIKASI,
    Permission.KAS_BACA,
    Permission.KEUANGAN_DETAIL_BACA,
    Permission.PERSETUJUAN_BACA,
    Permission.PENGELUARAN_SETUJUI,
    Permission.WILAYAH_KELOLA,
    Permission.PERIODE_BUKA,
    Permission.OPERASIONAL_TULIS,
    Permission.PENYULUHAN_TULIS,
    Permission.KELUAHAN_PROSES,
    Permission.PENGUMUMAN_TULIS,
    Permission.PENGGUNA_KELOLA,
    Permission.PENGATURAN_UBAH,
    Permission.LAPORAN_BACA,
    Permission.LAPORAN_PENGESAHKAN,
    Permission.AUDIT_BACA,
    Permission.AUDIT_EKSPOR,
    Permission.PEMBAYARAN_SETUJUI_BATAL,
  ],
  [UserRole.SEKRETARIS]: [
    Permission.DASHBOARD_BACA,
    Permission.PELANGGAN_BACA,
    Permission.TARIFF_BACA,
    Permission.PEMBAYARAN_BACA,
    Permission.TAGIHAN_BACA,
    Permission.TUNGGAKAN_BACA,
    Permission.SETORAN_BACA,
    Permission.KAS_BACA,
    Permission.PELANGGAN_UBAH,
    Permission.WILAYAH_KELOLA,
    Permission.KELUHAN_UMUM_PROSES,
    Permission.PENGUMUMAN_TULIS,
    Permission.PENGGUNA_KELOLA,
    Permission.PENGATURAN_ADMIN_UBAH,
    Permission.LAPORAN_BACA,
  ],
  [UserRole.BENDAHARA]: [
    Permission.DASHBOARD_BACA,
    Permission.PELANGGAN_BACA,
    Permission.TARIFF_BACA,
    Permission.PEMBAYARAN_BACA,
    Permission.TAGIHAN_BACA,
    Permission.TUNGGAKAN_BACA,
    Permission.SETORAN_BACA,
    Permission.TARIFF_USUL,
    Permission.PEMBAYARAN_AJUKAN_BATAL,
    Permission.SETORAN_VERIFIKASI,
    Permission.KAS_TULIS,
    Permission.KAS_BACA,
    Permission.KEUANGAN_BACA,
    Permission.KEUANGAN_TULIS,
    Permission.PERIODE_TUTUP,
    Permission.PENGATURAN_KEUANGAN_UBAH,
    Permission.LAPORAN_BACA,
    Permission.LAPORAN_AJUKAN_PENGESAHAN,
  ],
  [UserRole.SEKSI_IURAN]: [
    Permission.DASHBOARD_BACA,
    Permission.PELANGGAN_BACA,
    Permission.TARIFF_BACA,
    Permission.PEMBAYARAN_BACA,
    Permission.TAGIHAN_BACA,
    Permission.TUNGGAKAN_BACA,
    Permission.TUNGGAKAN_PROSES,
    Permission.SETORAN_BACA,
    Permission.TAGIHAN_GENERATE,
    Permission.TAGIHAN_AJUKAN_BATAL,
    Permission.PEMBAYARAN_CATAT,
    Permission.PEMBAYARAN_AJUKAN_BATAL,
    Permission.SETORAN_AJUHKAN,
    Permission.KELUHAN_IURAN_PROSES,
    Permission.LAPORAN_BACA,
  ],
  [UserRole.SEKSI_OPERASIONAL]: [
    Permission.DASHBOARD_BACA,
    Permission.PELANGGAN_BACA,
    Permission.OPERASIONAL_TULIS,
    Permission.KELUHAN_OPERASIONAL_PROSES,
    Permission.LAPORAN_BACA,
  ],
  [UserRole.SEKSI_PENYULUHAN]: [
    Permission.DASHBOARD_BACA,
    Permission.PELANGGAN_BACA,
    Permission.PENYULUHAN_TULIS,
    Permission.PENGUMUMAN_TULIS,
    Permission.LAPORAN_BACA,
  ],
  [UserRole.WARGA]: [Permission.PELANGGAN_BACA],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  if (!Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, role)) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function hasAnyPermission(role: UserRole, permissions: readonly Permission[]): boolean {
  if (!Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, role)) return false;
  const granted = ROLE_PERMISSIONS[role];
  return permissions.some((permission) => granted.includes(permission));
}

export function getPermissions(role: UserRole): Permission[] {
  if (!Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, role)) return [];
  return [...ROLE_PERMISSIONS[role]];
}

export function canInviteRole(actorRole: string, targetRole: UserRole): boolean {
  if (targetRole === UserRole.WARGA) return false;
  if (actorRole === UserRole.KETUA) return true;
  if (actorRole !== UserRole.SEKRETARIS) return false;

  const delegatedRoles: UserRole[] = [
    UserRole.SEKSI_IURAN,
    UserRole.SEKSI_OPERASIONAL,
    UserRole.SEKSI_PENYULUHAN,
  ];
  return delegatedRoles.includes(targetRole);
}

export function canManageUserRole(actorRole: string, targetRole: UserRole): boolean {
  if (actorRole === UserRole.KETUA) return true;
  if (actorRole !== UserRole.SEKRETARIS) return false;

  const delegatedRoles: UserRole[] = [
    UserRole.SEKSI_IURAN,
    UserRole.SEKSI_OPERASIONAL,
    UserRole.SEKSI_PENYULUHAN,
    UserRole.WARGA,
  ];
  return delegatedRoles.includes(targetRole);
}

export const ALL_ROLES: UserRole[] = Object.values(UserRole);
export const ALL_PERMISSIONS: Permission[] = Object.values(Permission);
