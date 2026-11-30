export const APP_CONFIG = {
  name: 'E-RESIK-TELUK',
  description: 'Sistem Manajemen Retribusi Sampah Kelurahan Teluk',
  version: '1.0.0',
  timezone: 'Asia/Jakarta',
  currency: 'IDR',
  locale: 'id-ID',
} as const;

export const PAGINATION = {
  defaultLimit: 20,
  maxLimit: 100,
  cursorFields: ['createdAt', 'id'] as const,
} as const;

export const FILE_UPLOAD = {
  maxSize: 5 * 1024 * 1024,
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp', '.pdf'],
} as const;

export const RATE_LIMIT = {
  login: { max: 5, windowMs: 15 * 60 * 1000 },
  register: { max: 3, windowMs: 15 * 60 * 1000 },
  resetPassword: { max: 3, windowMs: 60 * 60 * 1000 },
  export: { max: 10, windowMs: 60 * 60 * 1000 },
  downloadKuitansi: { max: 20, windowMs: 60 * 60 * 1000 },
} as const;

export const CRON_SCHEDULES = {
  generateTagihan: '5 17 * * *',
  sendReminders: '15 17 * * *',
  processOutbox: '*/5 * * * *',
} as const;

export const NOMOR_PREFIXES = {
  kuitansi: 'KWT',
  tagihan: 'TAG',
  pembayaran: 'BAY',
  setoran: 'STR',
  tunggakan: 'TUNG',
  tiket: 'TKT',
  jadwal: 'JAD',
  kegiatan: 'KEG',
} as const;

export const FINANCIAL = {
  dendaPersenPerBulan: 2,
  dendaMaksimalPersen: 50,
  tagihanJatuhTempoHari: 30,
  roundingUnit: 100,
} as const;

export const AUDIT_ACTIONS = {
  CREATE: 'create',
  READ: 'read',
  UPDATE: 'update',
  DELETE: 'delete',
  VERIFY: 'verify',
  APPROVE: 'approve',
  REJECT: 'reject',
  GENERATE: 'generate',
  CANCEL: 'cancel',
  PRINT: 'print',
  DOWNLOAD: 'download',
  EXPORT: 'export',
  IMPORT: 'import',
  TAGIH: 'tagih',
  TUTUP: 'tutup',
  BUKA: 'buka',
  LOGIN: 'login',
  LOGOUT: 'logout',
} as const;

export const ENTITY_TYPES = {
  USER: 'user',
  WILAYAH: 'wilayah',
  KATEGORI: 'kategori',
  PELANGGAN: 'pelanggan',
  TARIF: 'tarif',
  TAGIHAN: 'tagihan',
  PEMBAYARAN: 'pembayaran',
  TUNGGAKAN: 'tunggakan',
  SETORAN: 'setoran',
  KAS: 'kas',
  LAPORAN: 'laporan',
  KELUHAN: 'keluhan',
  PENGANGKUTAN: 'pengangkutan',
  PENYULUHAN: 'penyuluhan',
  PENGUMUMAN: 'pengumuman',
  SETTINGS: 'settings',
} as const;
