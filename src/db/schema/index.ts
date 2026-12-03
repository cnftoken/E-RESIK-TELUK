import { relations, sql } from 'drizzle-orm';
import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  date,
  boolean,
  integer,
  bigint,
  pgEnum,
  uniqueIndex,
  index,
  check,
  jsonb,
} from 'drizzle-orm/pg-core';

import {
  UserRole,
  PelangganStatus,
  StatusLayananPelanggan,
  TarifStatus,
  TagihanStatus,
  PembayaranMetode,
  StatusPembayaran,
  TunggakanStatus,
  SetoranStatus,
  BukuKasStatus,
  KeluhanStatus,
  PengumumanJenis,
  PengangkutanStatus,
  PengangkutanRealisasiStatus,
  KendalaOperasionalStatus,
  PenyuluhanJenis,
  PenyuluhanStatus,
  PermintaanPersetujuanStatus,
  JobRunStatus,
  PendaftaranWargaStatus,
} from '@/lib/domain';
import type { StoredDocumentation } from '@/lib/domain';

export const userRoleEnum = pgEnum('user_role', Object.values(UserRole) as [string, ...string[]]);
export const pelangganStatusEnum = pgEnum(
  'pelanggan_status',
  Object.values(PelangganStatus) as [string, ...string[]]
);
export const statusLayananPelangganEnum = pgEnum(
  'status_layanan_pelanggan',
  Object.values(StatusLayananPelanggan) as [string, ...string[]]
);
export const tarifStatusEnum = pgEnum(
  'tarif_status',
  Object.values(TarifStatus) as [string, ...string[]]
);
export const tagihanStatusEnum = pgEnum(
  'tagihan_status',
  Object.values(TagihanStatus) as [string, ...string[]]
);
export const pembayaranMetodeEnum = pgEnum(
  'pembayaran_metode',
  Object.values(PembayaranMetode) as [string, ...string[]]
);
export const statusPembayaranEnum = pgEnum(
  'status_pembayaran',
  Object.values(StatusPembayaran) as [string, ...string[]]
);
export const tunggakanStatusEnum = pgEnum(
  'tunggakan_status',
  Object.values(TunggakanStatus) as [string, ...string[]]
);
export const setoranStatusEnum = pgEnum(
  'setoran_status',
  Object.values(SetoranStatus) as [string, ...string[]]
);
export const bukuKasStatusEnum = pgEnum(
  'buku_kas_status',
  Object.values(BukuKasStatus) as [string, ...string[]]
);
export const keluhanStatusEnum = pgEnum(
  'keluhan_status',
  Object.values(KeluhanStatus) as [string, ...string[]]
);
export const pengumumanJenisEnum = pgEnum(
  'pengumuman_jenis',
  Object.values(PengumumanJenis) as [string, ...string[]]
);
export const pengangkutanStatusEnum = pgEnum(
  'pengangkutan_status',
  Object.values(PengangkutanStatus) as [string, ...string[]]
);
export const pengangkutanRealisasiStatusEnum = pgEnum(
  'pengangkutan_realisasi_status',
  Object.values(PengangkutanRealisasiStatus) as [string, ...string[]]
);
export const kendalaOperasionalStatusEnum = pgEnum(
  'kendala_operasional_status',
  Object.values(KendalaOperasionalStatus) as [string, ...string[]]
);
export const penyuluhanJenisEnum = pgEnum(
  'penyuluhan_jenis',
  Object.values(PenyuluhanJenis) as [string, ...string[]]
);
export const penyuluhanStatusEnum = pgEnum(
  'penyuluhan_status',
  Object.values(PenyuluhanStatus) as [string, ...string[]]
);
export const permintaanPersetujuanStatusEnum = pgEnum(
  'permintaan_persetujuan_status',
  Object.values(PermintaanPersetujuanStatus) as [string, ...string[]]
);
export const jobRunStatusEnum = pgEnum(
  'job_run_status',
  Object.values(JobRunStatus) as [string, ...string[]]
);
export const pendaftaranWargaStatusEnum = pgEnum(
  'pendaftaran_warga_status',
  Object.values(PendaftaranWargaStatus) as [string, ...string[]]
);

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    name: varchar('name', { length: 255 }).notNull(),
    image: text('image'),
    // Legacy application field; nullable because Better Auth stores credentials in accounts.
    passwordHash: varchar('password_hash', { length: 255 }),
    role: userRoleEnum('role').notNull().default(UserRole.WARGA),
    nikEncrypted: text('nik_encrypted'),
    nikIv: varchar('nik_iv', { length: 88 }),
    nikAuthTag: varchar('nik_auth_tag', { length: 88 }),
    nikKeyVersion: integer('nik_key_version').default(1),
    phone: varchar('phone', { length: 20 }),
    address: text('address'),
    rt: varchar('rt', { length: 10 }),
    rw: varchar('rw', { length: 10 }),
    wilayahId: uuid('wilayah_id'),
    isActive: boolean('is_active').notNull().default(true),
    banned: boolean('banned').notNull().default(false),
    banReason: text('ban_reason'),
    banExpires: timestamp('ban_expires', { withTimezone: true }),
    emailVerified: boolean('email_verified').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    emailIdx: uniqueIndex('users_email_idx').on(table.email),
    emailLowerIdx: uniqueIndex('users_email_lower_idx').on(sql`lower(btrim(${table.email}))`),
    roleIdx: index('users_role_idx').on(table.role),
    wilayahIdx: index('users_wilayah_idx').on(table.wilayahId),
  })
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    token: varchar('token', { length: 255 }).notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    ipAddress: varchar('ip_address', { length: 45 }),
    userAgent: text('user_agent'),
    impersonatedBy: uuid('impersonated_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userIdIdx: index('sessions_user_id_idx').on(table.userId),
    tokenIdx: uniqueIndex('sessions_token_idx').on(table.token),
  })
);

export const accounts = pgTable(
  'accounts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accountId: varchar('account_id', { length: 255 }).notNull(),
    providerId: varchar('provider_id', { length: 255 }).notNull(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: varchar('scope', { length: 255 }),
    password: varchar('password', { length: 255 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userIdIdx: index('accounts_user_id_idx').on(table.userId),
    providerAccountIdx: uniqueIndex('accounts_provider_account_idx').on(
      table.providerId,
      table.accountId
    ),
  })
);

export const verifications = pgTable(
  'verifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    identifier: varchar('identifier', { length: 255 }).notNull(),
    value: varchar('value', { length: 255 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    identifierIdx: index('verifications_identifier_idx').on(table.identifier),
  })
);

export const wilayah = pgTable(
  'wilayah',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kode: varchar('kode', { length: 50 }).notNull().unique(),
    nama: varchar('nama', { length: 100 }).notNull(),
    parentId: uuid('parent_id'),
    level: integer('level').notNull().default(1),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    kodeIdx: uniqueIndex('wilayah_kode_idx').on(table.kode),
    parentIdx: index('wilayah_parent_idx').on(table.parentId),
  })
);

export const kategori = pgTable(
  'kategori',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kode: varchar('kode', { length: 20 }).notNull().unique(),
    nama: varchar('nama', { length: 100 }).notNull(),
    deskripsi: text('deskripsi'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    kodeIdx: uniqueIndex('kategori_kode_idx').on(table.kode),
  })
);

export const pelanggan = pgTable(
  'pelanggan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nomorPelanggan: varchar('nomor_pelanggan', { length: 20 }).notNull().unique(),
    nama: varchar('nama', { length: 255 }).notNull(),
    nikEncrypted: text('nik_encrypted').notNull(),
    nikIv: varchar('nik_iv', { length: 88 }).notNull(),
    nikAuthTag: varchar('nik_auth_tag', { length: 88 }).notNull(),
    nikKeyVersion: integer('nik_key_version').notNull().default(1),
    nikHash: varchar('nik_hash', { length: 64 }),
    alamat: text('alamat').notNull(),
    rt: varchar('rt', { length: 10 }).notNull(),
    rw: varchar('rw', { length: 10 }).notNull(),
    wilayahId: uuid('wilayah_id').notNull(),
    kategoriId: uuid('kategori_id').notNull(),
    status: pelangganStatusEnum('status').notNull().default(PelangganStatus.AKTIF),
    statusLayanan: statusLayananPelangganEnum('status_layanan')
      .notNull()
      .default(StatusLayananPelanggan.MENUNGGU_AKTIVASI),
    tanggalMulaiLayanan: date('tanggal_mulai_layanan', { mode: 'date' }),
    tanggalMulaiPenagihan: date('tanggal_mulai_penagihan', { mode: 'date' }),
    layananDiaktifkanPada: timestamp('layanan_diaktifkan_pada', { withTimezone: true }),
    layananDiaktifkanOleh: uuid('layanan_diaktifkan_oleh').references(() => users.id, {
      onDelete: 'set null',
    }),
    noTelp: varchar('no_telp', { length: 20 }),
    noTelpHash: varchar('no_telp_hash', { length: 64 }),
    email: varchar('email', { length: 255 }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    tanggalDaftar: timestamp('tanggal_daftar', { withTimezone: true }).notNull().defaultNow(),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    verifiedBy: uuid('verified_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    nomorIdx: uniqueIndex('pelanggan_nomor_idx').on(table.nomorPelanggan),
    wilayahIdx: index('pelanggan_wilayah_idx').on(table.wilayahId),
    wilayahStatusIdx: index('pelanggan_wilayah_status_idx').on(table.wilayahId, table.status),
    namaTrgmIdx: index('pelanggan_nama_trgm_idx').using('gin', table.nama.op('gin_trgm_ops')),
    kategoriIdx: index('pelanggan_kategori_idx').on(table.kategoriId),
    statusIdx: index('pelanggan_status_idx').on(table.status),
    userIdx: uniqueIndex('pelanggan_user_id_idx').on(table.userId),
    nikHashIdx: uniqueIndex('pelanggan_nik_hash_idx')
      .on(table.nikHash)
      .where(sql`${table.nikHash} IS NOT NULL`),
    noTelpHashIdx: uniqueIndex('pelanggan_no_telp_hash_idx')
      .on(table.noTelpHash)
      .where(sql`${table.noTelpHash} IS NOT NULL`),
    emailLowerIdx: uniqueIndex('pelanggan_email_lower_idx')
      .on(sql`lower(btrim(${table.email}))`)
      .where(sql`${table.email} IS NOT NULL AND length(btrim(${table.email})) > 0`),
  })
);

export const tarif = pgTable(
  'tarif',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kode: varchar('kode', { length: 20 }).notNull().unique(),
    nama: varchar('nama', { length: 100 }).notNull(),
    kategoriId: uuid('kategori_id')
      .notNull()
      .references(() => kategori.id, { onDelete: 'restrict' }),
    nominal: bigint('nominal', { mode: 'bigint' }).notNull(),
    status: tarifStatusEnum('status').notNull().default(TarifStatus.DRAFT),
    berlakuMulai: timestamp('berlaku_mulai', { withTimezone: true }).notNull(),
    berlakuSampai: timestamp('berlaku_sampai', { withTimezone: true }),
    diusulkanOleh: uuid('diusulkan_oleh').references(() => users.id, { onDelete: 'restrict' }),
    approvedBy: uuid('approved_by').references(() => users.id, { onDelete: 'restrict' }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    dasarHukum: text('dasar_hukum'),
    catatan: text('catatan'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    kodeIdx: uniqueIndex('tarif_kode_idx').on(table.kode),
    kategoriIdx: index('tarif_kategori_idx').on(table.kategoriId),
    statusIdx: index('tarif_status_idx').on(table.status),
    berlakuIdx: index('tarif_berlaku_idx').on(table.berlakuMulai, table.berlakuSampai),
  })
);

export const tagihan = pgTable(
  'tagihan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nomorTagihan: varchar('nomor_tagihan', { length: 30 }).notNull().unique(),
    pelangganId: uuid('pelanggan_id').notNull(),
    tarifId: uuid('tarif_id').notNull(),
    periode: varchar('periode', { length: 7 }).notNull(),
    nominal: bigint('nominal', { mode: 'bigint' }).notNull(),
    dibayar: bigint('dibayar', { mode: 'bigint' })
      .notNull()
      .default(sql`0`),
    status: tagihanStatusEnum('status').notNull().default(TagihanStatus.TERBIT),
    jatuhTempo: timestamp('jatuh_tempo', { withTimezone: true }).notNull(),
    pengaturanSnapshot: jsonb('pengaturan_snapshot')
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    diterbitkanPada: timestamp('diterbitkan_pada', { withTimezone: true }).notNull().defaultNow(),
    dibatalkanPada: timestamp('dibatalkan_pada', { withTimezone: true }),
    dibatalkanOleh: uuid('dibatalkan_oleh'),
    alasanPembatalan: text('alasan_pembatalan'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    nomorIdx: uniqueIndex('tagihan_nomor_idx').on(table.nomorTagihan),
    pelangganIdx: index('tagihan_pelanggan_idx').on(table.pelangganId),
    tarifIdx: index('tagihan_tarif_idx').on(table.tarifId),
    periodeIdx: index('tagihan_periode_idx').on(table.periode),
    statusIdx: index('tagihan_status_idx').on(table.status),
    pelangganPeriodeIdx: uniqueIndex('tagihan_pelanggan_periode_idx').on(
      table.pelangganId,
      table.periode
    ),
    periodeStatusIdx: index('tagihan_periode_status_idx').on(table.periode, table.status),
    dibayarBoundsCheck: check(
      'tagihan_dibayar_bounds',
      sql`${table.dibayar} >= 0 AND ${table.dibayar} <= ${table.nominal}`
    ),
  })
);

export const pembayaran = pgTable(
  'pembayaran',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nomorPembayaran: varchar('nomor_pembayaran', { length: 30 }).notNull().unique(),
    tagihanId: uuid('tagihan_id'),
    pelangganId: uuid('pelanggan_id').notNull(),
    nominal: bigint('nominal', { mode: 'bigint' }).notNull(),
    metode: pembayaranMetodeEnum('metode').notNull().default(PembayaranMetode.TUNAI),
    status: statusPembayaranEnum('status').notNull().default(StatusPembayaran.AKTIF),
    referensi: varchar('referensi', { length: 100 }),
    idempotencyKey: varchar('idempotency_key', { length: 100 }).notNull().unique(),
    dicatatOleh: uuid('dicatat_oleh').notNull(),
    dicatatPada: timestamp('dicatat_pada', { withTimezone: true }).notNull().defaultNow(),
    dibatalkanPada: timestamp('dibatalkan_pada', { withTimezone: true }),
    dibatalkanOleh: uuid('dibatalkan_oleh'),
    alasanPembatalan: text('alasan_pembatalan'),
    pembayaranAsliId: uuid('pembayaran_asli_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    nomorIdx: uniqueIndex('pembayaran_nomor_idx').on(table.nomorPembayaran),
    tagihanIdx: index('pembayaran_tagihan_idx').on(table.tagihanId),
    pelangganIdx: index('pembayaran_pelanggan_idx').on(table.pelangganId),
    idempotencyIdx: uniqueIndex('pembayaran_idempotency_idx').on(table.idempotencyKey),
    dicatatOlehIdx: index('pembayaran_dicatat_oleh_idx').on(table.dicatatOleh),
    dicatatPadaIdx: index('pembayaran_dicatat_pada_idx').on(table.dicatatPada),
    pembayaranAsliIdx: index('pembayaran_asli_idx').on(table.pembayaranAsliId),
    nominalPositiveCheck: check('pembayaran_nominal_positive', sql`${table.nominal} > 0`),
  })
);

export const pembayaranAlokasi = pgTable(
  'pembayaran_alokasi',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pembayaranId: uuid('pembayaran_id')
      .notNull()
      .references(() => pembayaran.id, { onDelete: 'restrict' }),
    tagihanId: uuid('tagihan_id')
      .notNull()
      .references(() => tagihan.id, { onDelete: 'restrict' }),
    nominal: bigint('nominal', { mode: 'bigint' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    paymentInvoiceIdx: uniqueIndex('pembayaran_alokasi_payment_invoice_unique').on(
      table.pembayaranId,
      table.tagihanId
    ),
    invoiceIdx: index('pembayaran_alokasi_tagihan_idx').on(table.tagihanId),
    nominalPositiveCheck: check('pembayaran_alokasi_nominal_positive', sql`${table.nominal} > 0`),
  })
);

export const tagihanSaldoHistoris = pgTable(
  'tagihan_saldo_historis',
  {
    tagihanId: uuid('tagihan_id')
      .primaryKey()
      .references(() => tagihan.id, { onDelete: 'restrict' }),
    saldoDibayar: bigint('saldo_dibayar', { mode: 'bigint' }).notNull(),
    capturedAt: timestamp('captured_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    saldoNonnegativeCheck: check(
      'tagihan_saldo_historis_nonnegative',
      sql`${table.saldoDibayar} >= 0`
    ),
  })
);

export const pembayaranAlokasiReversal = pgTable(
  'pembayaran_alokasi_reversal',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pembayaranAlokasiId: uuid('pembayaran_alokasi_id')
      .notNull()
      .unique()
      .references(() => pembayaranAlokasi.id, { onDelete: 'restrict' }),
    pembayaranId: uuid('pembayaran_id')
      .notNull()
      .references(() => pembayaran.id, { onDelete: 'restrict' }),
    tagihanId: uuid('tagihan_id')
      .notNull()
      .references(() => tagihan.id, { onDelete: 'restrict' }),
    nominal: bigint('nominal', { mode: 'bigint' }).notNull(),
    alasan: text('alasan').notNull(),
    dibatalkanOleh: uuid('dibatalkan_oleh')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    invoiceIdx: index('pembayaran_alokasi_reversal_tagihan_idx').on(table.tagihanId),
    nominalPositiveCheck: check(
      'pembayaran_alokasi_reversal_nominal_positive',
      sql`${table.nominal} > 0`
    ),
    reasonCheck: check(
      'pembayaran_alokasi_reversal_reason_check',
      sql`length(trim(${table.alasan})) >= 5`
    ),
  })
);
export const kreditLedger = pgTable(
  'kredit_ledger',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pelangganId: uuid('pelanggan_id').notNull(),
    pembayaranId: uuid('pembayaran_id').references(() => pembayaran.id, { onDelete: 'restrict' }),
    tipe: varchar('tipe', { length: 32 }).notNull(),
    mutasi: bigint('mutasi', { mode: 'bigint' }).notNull(),
    idempotencyKey: varchar('idempotency_key', { length: 120 }).notNull().unique(),
    catatan: text('catatan'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    customerCreatedIdx: index('kredit_ledger_pelanggan_created_idx').on(
      table.pelangganId,
      table.createdAt,
      table.id
    ),
    paymentIdx: index('kredit_ledger_pembayaran_idx').on(table.pembayaranId),
    nonzeroCheck: check('kredit_ledger_mutasi_nonzero', sql`${table.mutasi} <> 0`),
    typeCheck: check(
      'kredit_ledger_tipe_check',
      sql`${table.tipe} IN ('penerimaan', 'pemakaian', 'pembatalan_penerimaan', 'penyesuaian')`
    ),
  })
);

export const setoranPembayaran = pgTable(
  'setoran_pembayaran',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    setoranId: uuid('setoran_id')
      .notNull()
      .references(() => setoran.id, { onDelete: 'restrict' }),
    pembayaranId: uuid('pembayaran_id')
      .notNull()
      .unique()
      .references(() => pembayaran.id, { onDelete: 'restrict' }),
    nominal: bigint('nominal', { mode: 'bigint' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    setoranIdx: index('setoran_pembayaran_setoran_idx').on(table.setoranId),
    nominalPositiveCheck: check('setoran_pembayaran_nominal_positive', sql`${table.nominal} > 0`),
  })
);

export const pembayaranRekonsiliasi = pgTable(
  'pembayaran_rekonsiliasi',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pembayaranId: uuid('pembayaran_id')
      .notNull()
      .unique()
      .references(() => pembayaran.id, { onDelete: 'restrict' }),
    status: varchar('status', { length: 20 }).notNull().default('perlu_rekonsiliasi'),
    alasan: text('alasan').notNull(),
    direkonsiliasiOleh: uuid('direkonsiliasi_oleh'),
    direkonsiliasiPada: timestamp('direkonsiliasi_pada', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    statusIdx: index('pembayaran_rekonsiliasi_status_idx').on(table.status),
    completionCheck: check(
      'pembayaran_rekonsiliasi_completion_check',
      sql`(
        (${table.status} = 'perlu_rekonsiliasi' AND ${table.direkonsiliasiOleh} IS NULL AND ${table.direkonsiliasiPada} IS NULL)
        OR
        (${table.status} = 'selesai' AND ${table.direkonsiliasiOleh} IS NOT NULL AND ${table.direkonsiliasiPada} IS NOT NULL)
      )`
    ),
  })
);

export const tunggakan = pgTable(
  'tunggakan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nomorTunggakan: varchar('nomor_tunggakan', { length: 30 }).notNull().unique(),
    pelangganId: uuid('pelanggan_id').notNull(),
    tagihanIds: uuid('tagihan_ids').array().notNull(),
    totalNominal: bigint('total_nominal', { mode: 'bigint' }).notNull(),
    status: tunggakanStatusEnum('status').notNull().default(TunggakanStatus.TERBUKA),
    ditagihOleh: uuid('ditagih_oleh'),
    ditagihPada: timestamp('ditagih_pada', { withTimezone: true }),
    lunasPada: timestamp('lunas_pada', { withTimezone: true }),
    catatan: text('catatan'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    nomorIdx: uniqueIndex('tunggakan_nomor_idx').on(table.nomorTunggakan),
    pelangganIdx: index('tunggakan_pelanggan_idx').on(table.pelangganId),
    statusIdx: index('tunggakan_status_idx').on(table.status),
  })
);

export const setoran = pgTable(
  'setoran',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nomorSetoran: varchar('nomor_setoran', { length: 30 }).notNull().unique(),
    petugasId: uuid('petugas_id').notNull(),
    periode: varchar('periode', { length: 7 }).notNull(),
    totalNominal: bigint('total_nominal', { mode: 'bigint' }).notNull(),
    totalDisetor: bigint('total_disetor', { mode: 'bigint' }),
    alasanSelisih: text('alasan_selisih'),
    status: setoranStatusEnum('status').notNull().default(SetoranStatus.DIAJUKAN),
    disetorPada: timestamp('disetor_pada', { withTimezone: true }).notNull().defaultNow(),
    diverifikasiOleh: uuid('diverifikasi_oleh'),
    diverifikasiPada: timestamp('diverifikasi_pada', { withTimezone: true }),
    catatan: text('catatan'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    nomorIdx: uniqueIndex('setoran_nomor_idx').on(table.nomorSetoran),
    petugasIdx: index('setoran_petugas_idx').on(table.petugasId),
    periodeIdx: index('setoran_periode_idx').on(table.periode),
    statusIdx: index('setoran_status_idx').on(table.status),
  })
);

export const setoranDetail = pgTable(
  'setoran_detail',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    setoranId: uuid('setoran_id').notNull(),
    pembayaranId: uuid('pembayaran_id').notNull(),
    nominal: bigint('nominal', { mode: 'bigint' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    setoranIdx: index('setoran_detail_setoran_idx').on(table.setoranId),
    pembayaranIdx: uniqueIndex('setoran_detail_pembayaran_idx').on(table.pembayaranId),
  })
);

export const bukuKas = pgTable(
  'buku_kas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    periode: varchar('periode', { length: 7 }).notNull().unique(),
    saldoAwal: bigint('saldo_awal', { mode: 'bigint' })
      .notNull()
      .default(sql`0`),
    totalPemasukan: bigint('total_pemasukan', { mode: 'bigint' })
      .notNull()
      .default(sql`0`),
    totalPengeluaran: bigint('total_pengeluaran', { mode: 'bigint' })
      .notNull()
      .default(sql`0`),
    saldoAkhir: bigint('saldo_akhir', { mode: 'bigint' })
      .notNull()
      .default(sql`0`),
    status: bukuKasStatusEnum('status').notNull().default(BukuKasStatus.DRAFT),
    ditutupOleh: uuid('ditutup_oleh'),
    ditutupPada: timestamp('ditutup_pada', { withTimezone: true }),
    dibukaOleh: uuid('dibuka_oleh'),
    dibukaPada: timestamp('dibuka_pada', { withTimezone: true }),
    catatan: text('catatan'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    periodeIdx: uniqueIndex('buku_kas_periode_idx').on(table.periode),
    statusIdx: index('buku_kas_status_idx').on(table.status),
  })
);

export const kasTransaksi = pgTable(
  'kas_transaksi',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    bukuKasId: uuid('buku_kas_id').notNull(),
    jenis: varchar('jenis', { length: 20 }).notNull(),
    nominal: bigint('nominal', { mode: 'bigint' }).notNull(),
    keterangan: text('keterangan').notNull(),
    referensiId: uuid('referensi_id'),
    referensiTipe: varchar('referensi_tipe', { length: 50 }),
    dicatatOleh: uuid('dicatat_oleh').notNull(),
    dicatatPada: timestamp('dicatat_pada', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    bukuKasIdx: index('kas_transaksi_buku_kas_idx').on(table.bukuKasId),
    referensiIdx: index('kas_transaksi_referensi_idx').on(table.referensiId, table.referensiTipe),
  })
);

export const pengeluaranKeuangan = pgTable(
  'pengeluaran_keuangan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    bukuKasId: uuid('buku_kas_id')
      .notNull()
      .references(() => bukuKas.id, { onDelete: 'restrict' }),
    kasTransaksiId: uuid('kas_transaksi_id')
      .notNull()
      .unique('pengeluaran_keuangan_kas_transaksi_id_key')
      .references(() => kasTransaksi.id, { onDelete: 'restrict' }),
    jenis: varchar('jenis', { length: 20 }).notNull(),
    kategori: varchar('kategori', { length: 100 }).notNull(),
    tanggal: date('tanggal', { mode: 'date' }).notNull(),
    periode: varchar('periode', { length: 7 }).notNull(),
    penerima: varchar('penerima', { length: 255 }),
    nominal: bigint('nominal', { mode: 'bigint' }).notNull(),
    nomorBukti: varchar('nomor_bukti', { length: 100 }),
    keterangan: varchar('keterangan', { length: 500 }).notNull(),
    dicatatOleh: uuid('dicatat_oleh')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    dicatatPada: timestamp('dicatat_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    periodeTanggalIdx: index('pengeluaran_keuangan_periode_tanggal_idx').on(
      table.periode,
      table.tanggal
    ),
    jenisIdx: index('pengeluaran_keuangan_jenis_idx').on(table.jenis),
    gajiUnikIdx: uniqueIndex('pengeluaran_keuangan_gaji_unik_idx')
      .on(table.periode, sql`lower(btrim(${table.penerima}))`)
      .where(sql`${table.jenis} = 'gaji'`),
    nominalPositiveCheck: check(
      'pengeluaran_keuangan_nominal_positive',
      sql`${table.nominal} > 0`
    ),
    jenisCheck: check(
      'pengeluaran_keuangan_jenis_check',
      sql`${table.jenis} in ('operasional', 'gaji', 'lainnya')`
    ),
    periodeCheck: check(
      'pengeluaran_keuangan_periode_check',
      sql`length(${table.periode}) = 7`
    ),
    gajiFieldsCheck: check(
      'pengeluaran_keuangan_gaji_fields_check',
      sql`
        ${table.jenis} <> 'gaji'
        or (${table.penerima} is not null and length(btrim(${table.penerima})) > 0)
      `
    ),
    tanggalPeriodeCheck: check(
      'pengeluaran_keuangan_tanggal_periode_check',
      sql`to_char(${table.tanggal}, 'YYYY-MM') = ${table.periode}`
    ),
  })
);

export const keluhan = pgTable(
  'keluhan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nomorTiket: varchar('nomor_tiket', { length: 30 }).notNull().unique(),
    pelangganId: uuid('pelanggan_id').notNull(),
    judul: varchar('judul', { length: 255 }).notNull(),
    deskripsi: text('deskripsi').notNull(),
    status: keluhanStatusEnum('status').notNull().default(KeluhanStatus.BARU),
    ditanganiOleh: uuid('ditangani_oleh'),
    ditanganiPada: timestamp('ditangani_pada', { withTimezone: true }),
    selesaiPada: timestamp('selesai_pada', { withTimezone: true }),
    catatanPenanganan: text('catatan_penanganan'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    nomorIdx: uniqueIndex('keluhan_nomor_idx').on(table.nomorTiket),
    pelangganIdx: index('keluhan_pelanggan_idx').on(table.pelangganId),
    statusIdx: index('keluhan_status_idx').on(table.status),
  })
);

export const rute = pgTable(
  'rute',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kode: varchar('kode', { length: 30 }).notNull().unique(),
    nama: varchar('nama', { length: 255 }).notNull(),
    deskripsi: text('deskripsi'),
    wilayahId: uuid('wilayah_id').references(() => wilayah.id, { onDelete: 'restrict' }),
    aktif: boolean('aktif').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    wilayahIdx: index('rute_wilayah_idx').on(table.wilayahId),
    aktifIdx: index('rute_aktif_idx').on(table.aktif),
  })
);

export const kendaraan = pgTable(
  'kendaraan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nomorPolisi: varchar('nomor_polisi', { length: 20 }).notNull().unique(),
    jenis: varchar('jenis', { length: 100 }).notNull(),
    kapasitas: integer('kapasitas'),
    aktif: boolean('aktif').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    aktifIdx: index('kendaraan_aktif_idx').on(table.aktif),
  })
);

export const pengangkutan = pgTable(
  'pengangkutan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nomorJadwal: varchar('nomor_jadwal', { length: 30 }).notNull().unique(),
    targetWilayahId: uuid('target_wilayah_id').references(() => wilayah.id, {
      onDelete: 'restrict',
    }),
    tanggal: timestamp('tanggal', { withTimezone: true }).notNull(),
    rute: varchar('rute', { length: 255 }).notNull(),
    petugasIds: uuid('petugas_ids').array().notNull(),
    kendaraan: varchar('kendaraan', { length: 100 }),
    status: pengangkutanStatusEnum('status').notNull().default(PengangkutanStatus.DRAFT),
    catatan: text('catatan'),
    ruteId: uuid('rute_id').references(() => rute.id, { onDelete: 'restrict' }),
    kendaraanId: uuid('kendaraan_id').references(() => kendaraan.id, { onDelete: 'restrict' }),
    petugasLapanganIds: uuid('petugas_lapangan_ids').array().notNull().default([]),
    frekuensi: varchar('frekuensi', { length: 80 }),
    realisasiStatus: pengangkutanRealisasiStatusEnum('realisasi_status'),
    alasanBatal: text('alasan_batal'),
    dokumentasi: jsonb('dokumentasi').$type<StoredDocumentation[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    nomorIdx: uniqueIndex('pengangkutan_nomor_idx').on(table.nomorJadwal),
    tanggalIdx: index('pengangkutan_tanggal_idx').on(table.tanggal),
    statusIdx: index('pengangkutan_status_idx').on(table.status),
    kendaraanJadwalIdx: uniqueIndex('pengangkutan_kendaraan_jadwal_unique')
      .on(table.kendaraanId, sql`date_trunc('hour', ${table.tanggal} AT TIME ZONE 'Asia/Jakarta')`)
      .where(sql`${table.kendaraanId} IS NOT NULL AND ${table.status} <> 'dibatalkan'`),
  })
);

export const petugasLapangan = pgTable(
  'petugas_lapangan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nama: varchar('nama', { length: 255 }).notNull(),
    kontak: varchar('kontak', { length: 50 }),
    wilayahId: uuid('wilayah_id').references(() => wilayah.id, { onDelete: 'set null' }),
    aktif: boolean('aktif').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    wilayahIdx: index('petugas_lapangan_wilayah_idx').on(table.wilayahId),
    aktifIdx: index('petugas_lapangan_aktif_idx').on(table.aktif),
  })
);

export const kendalaOperasional = pgTable(
  'kendala_operasional',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pengangkutanId: uuid('pengangkutan_id').references(() => pengangkutan.id, {
      onDelete: 'set null',
    }),
    wilayahId: uuid('wilayah_id')
      .notNull()
      .references(() => wilayah.id, { onDelete: 'restrict' }),
    judul: varchar('judul', { length: 255 }).notNull(),
    deskripsi: text('deskripsi').notNull(),
    status: kendalaOperasionalStatusEnum('status').notNull().default(KendalaOperasionalStatus.BUKA),
    ditanganiOleh: uuid('ditangani_oleh').references(() => users.id, { onDelete: 'set null' }),
    dibuatOleh: uuid('dibuat_oleh')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    statusWilayahIdx: index('kendala_operasional_status_wilayah_idx').on(
      table.status,
      table.wilayahId
    ),
    pengangkutanIdx: index('kendala_operasional_pengangkutan_idx').on(table.pengangkutanId),
  })
);

export const penyuluhan = pgTable(
  'penyuluhan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nomorKegiatan: varchar('nomor_kegiatan', { length: 30 }).notNull().unique(),
    judul: varchar('judul', { length: 255 }).notNull(),
    deskripsi: text('deskripsi'),
    tanggal: timestamp('tanggal', { withTimezone: true }).notNull(),
    lokasi: varchar('lokasi', { length: 255 }),
    narasumber: varchar('narasumber', { length: 255 }),
    pesertaIds: uuid('peserta_ids').array(),
    jenis: penyuluhanJenisEnum('jenis').notNull().default(PenyuluhanJenis.EDUKASI),
    penanggungJawabId: uuid('penanggung_jawab_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    isPublic: boolean('is_public').notNull().default(false),
    dokumentasi: jsonb('dokumentasi').$type<StoredDocumentation[]>().notNull().default([]),
    status: penyuluhanStatusEnum('status').notNull().default(PenyuluhanStatus.DRAFT),
    catatan: text('catatan'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    nomorIdx: uniqueIndex('penyuluhan_nomor_idx').on(table.nomorKegiatan),
    tanggalIdx: index('penyuluhan_tanggal_idx').on(table.tanggal),
    statusIdx: index('penyuluhan_status_idx').on(table.status),
  })
);

export const kegiatanPeserta = pgTable(
  'kegiatan_peserta',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kegiatanId: uuid('kegiatan_id')
      .notNull()
      .references(() => penyuluhan.id, { onDelete: 'cascade' }),
    pelangganId: uuid('pelanggan_id').references(() => pelanggan.id, { onDelete: 'set null' }),
    nama: varchar('nama', { length: 255 }).notNull(),
    kontak: varchar('kontak', { length: 50 }),
    hadir: boolean('hadir').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    kegiatanIdx: index('kegiatan_peserta_kegiatan_idx').on(table.kegiatanId),
    pelangganIdx: index('kegiatan_peserta_pelanggan_idx').on(table.pelangganId),
    kegiatanPelangganIdx: uniqueIndex('kegiatan_peserta_unique_customer_idx')
      .on(table.kegiatanId, table.pelangganId)
      .where(sql`${table.pelangganId} IS NOT NULL`),
  })
);
export const pengumuman = pgTable(
  'pengumuman',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    judul: varchar('judul', { length: 255 }).notNull(),
    konten: text('konten').notNull(),
    jenis: pengumumanJenisEnum('jenis').notNull().default(PengumumanJenis.UMUM),
    prioritas: integer('prioritas').notNull().default(0),
    dilihatOleh: uuid('dilihat_oleh').array(),
    targetWilayahId: uuid('target_wilayah_id'),
    targetKategoriId: uuid('target_kategori_id'),
    archived: boolean('archived').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(false),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    expiredAt: timestamp('expired_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    jenisIdx: index('pengumuman_jenis_idx').on(table.jenis),
    publishedIdx: index('pengumuman_published_idx').on(table.isPublished, table.publishedAt),
  })
);

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id'),
    action: varchar('action', { length: 100 }).notNull(),
    entity: varchar('entity', { length: 50 }).notNull(),
    entityId: text('entity_id'),
    oldData: text('old_data'),
    newData: text('new_data'),
    ipAddress: varchar('ip_address', { length: 45 }),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userIdx: index('audit_log_user_idx').on(table.userId),
    entityIdx: index('audit_log_entity_idx').on(table.entity, table.entityId),
    actionIdx: index('audit_log_action_idx').on(table.action),
    createdAtIdx: index('audit_log_created_at_idx').on(table.createdAt),
  })
);

export const nomorUrut = pgTable(
  'nomor_urut',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    prefix: varchar('prefix', { length: 10 }).notNull(),
    periode: varchar('periode', { length: 7 }).notNull(),
    lastNumber: integer('last_number').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    prefixPeriodeIdx: uniqueIndex('nomor_urut_prefix_periode_idx').on(table.prefix, table.periode),
  })
);

export const outboxNotifikasi = pgTable(
  'outbox_notifikasi',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    channel: varchar('channel', { length: 20 }).notNull(),
    recipient: varchar('recipient', { length: 255 }).notNull(),
    subject: varchar('subject', { length: 255 }),
    body: text('body').notNull(),
    status: varchar('status', { length: 20 }).notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    statusIdx: index('outbox_notifikasi_status_idx').on(table.status),
    createdAtIdx: index('outbox_notifikasi_created_at_idx').on(table.createdAt),
  })
);

export const settings = pgTable('settings', {
  key: varchar('key', { length: 100 }).primaryKey(),
  value: text('value').notNull(),
  description: text('description'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const periodeKunci = pgTable(
  'periode_kunci',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    periode: varchar('periode', { length: 7 }).notNull().unique(),
    ditutupOleh: uuid('ditutup_oleh').references(() => users.id, { onDelete: 'restrict' }),
    ditutupPada: timestamp('ditutup_pada', { withTimezone: true }),
    dibukaOleh: uuid('dibuka_oleh').references(() => users.id, { onDelete: 'restrict' }),
    dibukaPada: timestamp('dibuka_pada', { withTimezone: true }),
    alasanPembukaan: text('alasan_pembukaan'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    periodeIdx: uniqueIndex('periode_kunci_periode_idx').on(table.periode),
  })
);

export const jobRun = pgTable(
  'job_run',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nama: varchar('nama', { length: 100 }).notNull(),
    periode: varchar('periode', { length: 7 }),
    mulai: timestamp('mulai', { withTimezone: true }).notNull().defaultNow(),
    selesai: timestamp('selesai', { withTimezone: true }),
    status: jobRunStatusEnum('status').notNull().default(JobRunStatus.BERJALAN),
    jumlahDiproses: integer('jumlah_diproses').notNull().default(0),
    catatan: text('catatan'),
  },
  (table) => ({
    namaIdx: index('job_run_nama_idx').on(table.nama, table.mulai),
    statusIdx: index('job_run_status_idx').on(table.status),
  })
);

export const reportExportJob = pgTable(
  'report_export_job',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    format: varchar('format', { length: 10 }).notNull(),
    filters: jsonb('filters')
      .$type<{ periode: string; tanggalMulai: string; tanggalSelesai: string }>()
      .notNull(),
    status: varchar('status', { length: 20 }).notNull().default('queued'),
    storageKey: text('storage_key'),
    filename: varchar('filename', { length: 255 }),
    contentType: varchar('content_type', { length: 120 }),
    rowCount: integer('row_count').notNull().default(0),
    error: text('error'),
    attempts: integer('attempts').notNull().default(0),
    requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
    startedAt: timestamp('started_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userRequestedIdx: index('report_export_job_user_requested_idx').on(
      table.userId,
      table.requestedAt
    ),
    statusRequestedIdx: index('report_export_job_status_requested_idx').on(
      table.status,
      table.requestedAt
    ),
    expiresIdx: index('report_export_job_expires_idx')
      .on(table.expiresAt)
      .where(sql`${table.expiresAt} IS NOT NULL`),
    formatCheck: check(
      'report_export_job_format_check',
      sql`${table.format} IN ('csv', 'pdf', 'xlsx')`
    ),
    statusCheck: check(
      'report_export_job_status_check',
      sql`${table.status} IN ('queued', 'processing', 'completed', 'failed', 'expired')`
    ),
    rowCountCheck: check('report_export_job_row_count_check', sql`${table.rowCount} >= 0`),
    attemptsCheck: check('report_export_job_attempts_check', sql`${table.attempts} >= 0`),
  })
);

export const reportExportRateLimit = pgTable(
  'report_export_rate_limit',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    windowStartedAt: timestamp('window_started_at', { withTimezone: true }).notNull(),
    requestCount: integer('request_count').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    requestCountCheck: check(
      'report_export_rate_limit_count_check',
      sql`${table.requestCount} >= 1`
    ),
  })
);

export const permintaanPersetujuan = pgTable(
  'permintaan_persetujuan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    jenis: varchar('jenis', { length: 50 }).notNull(),
    payload: text('payload').notNull(),
    diajukanOleh: uuid('diajukan_oleh')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    status: permintaanPersetujuanStatusEnum('status')
      .notNull()
      .default(PermintaanPersetujuanStatus.MENUNGGU),
    diputuskanOleh: uuid('diputuskan_oleh').references(() => users.id, { onDelete: 'restrict' }),
    diputuskanPada: timestamp('diputuskan_pada', { withTimezone: true }),
    alasan: text('alasan'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    statusIdx: index('permintaan_persetujuan_status_idx').on(table.status),
    jenisIdx: index('permintaan_persetujuan_jenis_idx').on(table.jenis),
    diajukanIdx: index('permintaan_persetujuan_diajukan_idx').on(table.diajukanOleh),
  })
);

export const loginAttempt = pgTable(
  'login_attempt',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    gagal: integer('gagal').notNull().default(0),
    jendelaMulai: timestamp('jendela_mulai', { withTimezone: true }).notNull().defaultNow(),
    terkunciSampai: timestamp('terkunci_sampai', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    emailIdx: uniqueIndex('login_attempt_email_idx').on(table.email),
  })
);

export const userInvitation = pgTable(
  'user_invitation',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull(),
    role: userRoleEnum('role').notNull(),
    wilayahId: uuid('wilayah_id').references(() => wilayah.id, { onDelete: 'set null' }),
    pelangganId: uuid('pelanggan_id').references(() => pelanggan.id, { onDelete: 'set null' }),
    tokenHash: varchar('token_hash', { length: 255 }).notNull().unique(),
    invitedBy: uuid('invited_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    emailIdx: index('user_invitation_email_idx').on(table.email),
    tokenHashIdx: uniqueIndex('user_invitation_token_hash_idx').on(table.tokenHash),
    expiresIdx: index('user_invitation_expires_idx').on(table.expiresAt),
    acceptedIdx: index('user_invitation_accepted_idx').on(table.acceptedAt),
    pendingPelangganIdx: uniqueIndex('user_invitation_pending_pelanggan_idx')
      .on(table.pelangganId)
      .where(sql`${table.acceptedAt} IS NULL AND ${table.pelangganId} IS NOT NULL`),
  })
);

export const userRegistrationRequest = pgTable(
  'user_registration_request',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    pelangganId: uuid('pelanggan_id').references(() => pelanggan.id, { onDelete: 'restrict' }),
    nomorPelanggan: varchar('nomor_pelanggan', { length: 20 }),
    kategoriId: uuid('kategori_id').references(() => kategori.id, { onDelete: 'set null' }),
    status: pendaftaranWargaStatusEnum('status').notNull().default(PendaftaranWargaStatus.PENDING),
    reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  },
  (table) => ({
    userIdx: index('user_registration_request_user_idx').on(table.userId),
    statusIdx: index('user_registration_request_status_idx').on(table.status),
    pendingCustomerIdx: uniqueIndex('user_registration_request_pending_customer_idx')
      .on(table.pelangganId)
      .where(sql`${table.status} = 'pending'`),
    pendingUserIdx: uniqueIndex('user_registration_request_pending_user_idx')
      .on(table.userId)
      .where(sql`${table.status} = 'pending' AND ${table.userId} IS NOT NULL`),
    reviewFieldsCheck: check(
      'user_registration_review_fields_check',
      sql`(${table.status} = 'pending' AND ${table.userId} IS NOT NULL AND ${table.reviewedBy} IS NULL AND ${table.reviewedAt} IS NULL) OR (${table.status} = 'approved' AND ${table.userId} IS NOT NULL AND ${table.reviewedBy} IS NOT NULL AND ${table.reviewedAt} IS NOT NULL) OR (${table.status} = 'rejected' AND ${table.userId} IS NULL AND ${table.reviewedBy} IS NOT NULL AND ${table.reviewedAt} IS NOT NULL)`
    ),
  })
);

export const registrationAttempt = pgTable(
  'registration_attempt',
  {
    customerKeyHash: varchar('customer_key_hash', { length: 64 }).primaryKey(),
    attempts: integer('attempts').notNull().default(0),
    windowStartedAt: timestamp('window_started_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    windowStartedAtIdx: index('registration_attempt_window_started_idx').on(table.windowStartedAt),
    attemptsCheck: check('registration_attempt_count_check', sql`${table.attempts} >= 0`),
  })
);

export const usersRelations = relations(users, ({ one, many: _many }) => ({
  wilayah: one(wilayah, { fields: [users.wilayahId], references: [wilayah.id] }),
  linkedPelanggan: one(pelanggan, {
    fields: [users.id],
    references: [pelanggan.userId],
    relationName: 'accountLink',
  }),
  verifiedPelanggan: _many(pelanggan, { relationName: 'verifiedBy' }),
  approvedTarif: _many(tarif, { relationName: 'approvedBy' }),
  cancelledTagihan: _many(tagihan, { relationName: 'cancelledBy' }),
  cancelledPembayaran: _many(pembayaran, { relationName: 'cancelledBy' }),
  recordedPembayaran: _many(pembayaran, { relationName: 'recordedBy' }),
  tunggakanAssigned: _many(tunggakan, { relationName: 'assignedTo' }),
  setoranVerified: _many(setoran, { relationName: 'verifiedBy' }),
  kasClosed: _many(bukuKas, { relationName: 'closedBy' }),
  kasOpened: _many(bukuKas, { relationName: 'openedBy' }),
  keluhanHandled: _many(keluhan, { relationName: 'handledBy' }),
  auditLogs: _many(auditLog),
}));

export const wilayahRelations = relations(wilayah, ({ one, many: _many }) => ({
  parent: one(wilayah, {
    fields: [wilayah.parentId],
    references: [wilayah.id],
    relationName: 'children',
  }),
  children: _many(wilayah, { relationName: 'children' }),
  users: _many(users),
  pelanggan: _many(pelanggan),
}));

export const kategoriRelations = relations(kategori, ({ many: _many }) => ({
  pelanggan: _many(pelanggan),
  tarif: _many(tarif),
}));

export const pelangganRelations = relations(pelanggan, ({ one, many: _many }) => ({
  wilayah: one(wilayah, { fields: [pelanggan.wilayahId], references: [wilayah.id] }),
  kategori: one(kategori, { fields: [pelanggan.kategoriId], references: [kategori.id] }),
  user: one(users, {
    fields: [pelanggan.userId],
    references: [users.id],
    relationName: 'accountLink',
  }),
  verifiedBy: one(users, {
    fields: [pelanggan.verifiedBy],
    references: [users.id],
    relationName: 'verifiedBy',
  }),
  tagihan: _many(tagihan),
  pembayaran: _many(pembayaran),
  tunggakan: _many(tunggakan),
  keluhan: _many(keluhan),
}));

export const tarifRelations = relations(tarif, ({ one, many: _many }) => ({
  kategori: one(kategori, { fields: [tarif.kategoriId], references: [kategori.id] }),
  approvedBy: one(users, {
    fields: [tarif.approvedBy],
    references: [users.id],
    relationName: 'approvedBy',
  }),
  tagihan: _many(tagihan),
}));

export const tagihanRelations = relations(tagihan, ({ one, many: _many }) => ({
  pelanggan: one(pelanggan, { fields: [tagihan.pelangganId], references: [pelanggan.id] }),
  tarif: one(tarif, { fields: [tagihan.tarifId], references: [tarif.id] }),
  cancelledBy: one(users, {
    fields: [tagihan.dibatalkanOleh],
    references: [users.id],
    relationName: 'cancelledBy',
  }),
  pembayaran: _many(pembayaran),
  allocations: _many(pembayaranAlokasi),
  historicalBalance: one(tagihanSaldoHistoris, {
    fields: [tagihan.id],
    references: [tagihanSaldoHistoris.tagihanId],
  }),
}));

export const pembayaranRelations = relations(pembayaran, ({ one, many: _many }) => ({
  tagihan: one(tagihan, { fields: [pembayaran.tagihanId], references: [tagihan.id] }),
  pelanggan: one(pelanggan, { fields: [pembayaran.pelangganId], references: [pelanggan.id] }),
  recordedBy: one(users, {
    fields: [pembayaran.dicatatOleh],
    references: [users.id],
    relationName: 'recordedBy',
  }),
  cancelledBy: one(users, {
    fields: [pembayaran.dibatalkanOleh],
    references: [users.id],
    relationName: 'cancelledBy',
  }),
  originalPayment: one(pembayaran, {
    fields: [pembayaran.pembayaranAsliId],
    references: [pembayaran.id],
    relationName: 'reversal',
  }),
  reversal: one(pembayaran, {
    fields: [pembayaran.pembayaranAsliId],
    references: [pembayaran.id],
    relationName: 'reversal',
  }),
  setoranDetail: _many(setoranDetail),
  setoranPembayaran: _many(setoranPembayaran),
  allocations: _many(pembayaranAlokasi),
  allocationReversals: _many(pembayaranAlokasiReversal),
}));

export const pembayaranAlokasiRelations = relations(pembayaranAlokasi, ({ one, many: _many }) => ({
  pembayaran: one(pembayaran, {
    fields: [pembayaranAlokasi.pembayaranId],
    references: [pembayaran.id],
  }),
  tagihan: one(tagihan, {
    fields: [pembayaranAlokasi.tagihanId],
    references: [tagihan.id],
  }),
  reversals: _many(pembayaranAlokasiReversal),
}));

export const pembayaranAlokasiReversalRelations = relations(
  pembayaranAlokasiReversal,
  ({ one }) => ({
    allocation: one(pembayaranAlokasi, {
      fields: [pembayaranAlokasiReversal.pembayaranAlokasiId],
      references: [pembayaranAlokasi.id],
    }),
    pembayaran: one(pembayaran, {
      fields: [pembayaranAlokasiReversal.pembayaranId],
      references: [pembayaran.id],
    }),
    tagihan: one(tagihan, {
      fields: [pembayaranAlokasiReversal.tagihanId],
      references: [tagihan.id],
    }),
  })
);

export const tagihanSaldoHistorisRelations = relations(tagihanSaldoHistoris, ({ one }) => ({
  tagihan: one(tagihan, {
    fields: [tagihanSaldoHistoris.tagihanId],
    references: [tagihan.id],
  }),
}));

export const tunggakanRelations = relations(tunggakan, ({ one, many: _many }) => ({
  pelanggan: one(pelanggan, { fields: [tunggakan.pelangganId], references: [pelanggan.id] }),
  assignedTo: one(users, {
    fields: [tunggakan.ditagihOleh],
    references: [users.id],
    relationName: 'assignedTo',
  }),
}));

export const setoranRelations = relations(setoran, ({ one, many: _many }) => ({
  petugas: one(users, { fields: [setoran.petugasId], references: [users.id] }),
  verifiedBy: one(users, {
    fields: [setoran.diverifikasiOleh],
    references: [users.id],
    relationName: 'verifiedBy',
  }),
  details: _many(setoranDetail),
  payments: _many(setoranPembayaran),
}));

export const setoranDetailRelations = relations(setoranDetail, ({ one }) => ({
  setoran: one(setoran, { fields: [setoranDetail.setoranId], references: [setoran.id] }),
  pembayaran: one(pembayaran, {
    fields: [setoranDetail.pembayaranId],
    references: [pembayaran.id],
  }),
}));

export const setoranPembayaranRelations = relations(setoranPembayaran, ({ one }) => ({
  setoran: one(setoran, { fields: [setoranPembayaran.setoranId], references: [setoran.id] }),
  pembayaran: one(pembayaran, {
    fields: [setoranPembayaran.pembayaranId],
    references: [pembayaran.id],
  }),
}));

export const bukuKasRelations = relations(bukuKas, ({ one, many: _many }) => ({
  closedBy: one(users, {
    fields: [bukuKas.ditutupOleh],
    references: [users.id],
    relationName: 'closedBy',
  }),
  openedBy: one(users, {
    fields: [bukuKas.dibukaOleh],
    references: [users.id],
    relationName: 'openedBy',
  }),
  transaksi: _many(kasTransaksi),
}));

export const kasTransaksiRelations = relations(kasTransaksi, ({ one }) => ({
  bukuKas: one(bukuKas, { fields: [kasTransaksi.bukuKasId], references: [bukuKas.id] }),
}));

export const keluhanRelations = relations(keluhan, ({ one }) => ({
  pelanggan: one(pelanggan, { fields: [keluhan.pelangganId], references: [pelanggan.id] }),
  handledBy: one(users, {
    fields: [keluhan.ditanganiOleh],
    references: [users.id],
    relationName: 'handledBy',
  }),
}));

export const pengangkutanRelations = relations(pengangkutan, ({ one, many: _many }) => ({
  petugas: _many(users, { relationName: 'pengangkutanPetugas' }),
  rute: one(rute, { fields: [pengangkutan.ruteId], references: [rute.id] }),
  kendaraan: one(kendaraan, {
    fields: [pengangkutan.kendaraanId],
    references: [kendaraan.id],
  }),
  kendala: _many(kendalaOperasional),
}));

export const penyuluhanRelations = relations(penyuluhan, ({ one, many: _many }) => ({
  penanggungJawab: one(users, {
    fields: [penyuluhan.penanggungJawabId],
    references: [users.id],
  }),
  peserta: _many(kegiatanPeserta),
}));

export const kegiatanPesertaRelations = relations(kegiatanPeserta, ({ one }) => ({
  kegiatan: one(penyuluhan, {
    fields: [kegiatanPeserta.kegiatanId],
    references: [penyuluhan.id],
  }),
  pelanggan: one(pelanggan, {
    fields: [kegiatanPeserta.pelangganId],
    references: [pelanggan.id],
  }),
}));

export const kendalaOperasionalRelations = relations(kendalaOperasional, ({ one }) => ({
  pengangkutan: one(pengangkutan, {
    fields: [kendalaOperasional.pengangkutanId],
    references: [pengangkutan.id],
  }),
  wilayah: one(wilayah, {
    fields: [kendalaOperasional.wilayahId],
    references: [wilayah.id],
  }),
  assignedTo: one(users, {
    fields: [kendalaOperasional.ditanganiOleh],
    references: [users.id],
    relationName: 'kendalaAssignedTo',
  }),
  createdBy: one(users, {
    fields: [kendalaOperasional.dibuatOleh],
    references: [users.id],
    relationName: 'kendalaCreatedBy',
  }),
}));
`
    ),
    gajiFieldsCheck: check(
      'pengeluaran_keuangan_gaji_fields_check',
      sql`${table.jenis} <> 'gaji' or (${table.penerima} is not null and length(btrim(${table.penerima})) > 0)`
    ),
    tanggalPeriodeCheck: check(
      'pengeluaran_keuangan_tanggal_periode_check',
      sql`to_char(${table.tanggal}, 'YYYY-MM') = ${table.periode}`
    ),
  })
);

export const keluhan = pgTable(
  'keluhan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nomorTiket: varchar('nomor_tiket', { length: 30 }).notNull().unique(),
    pelangganId: uuid('pelanggan_id').notNull(),
    judul: varchar('judul', { length: 255 }).notNull(),
    deskripsi: text('deskripsi').notNull(),
    status: keluhanStatusEnum('status').notNull().default(KeluhanStatus.BARU),
    ditanganiOleh: uuid('ditangani_oleh'),
    ditanganiPada: timestamp('ditangani_pada', { withTimezone: true }),
    selesaiPada: timestamp('selesai_pada', { withTimezone: true }),
    catatanPenanganan: text('catatan_penanganan'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    nomorIdx: uniqueIndex('keluhan_nomor_idx').on(table.nomorTiket),
    pelangganIdx: index('keluhan_pelanggan_idx').on(table.pelangganId),
    statusIdx: index('keluhan_status_idx').on(table.status),
  })
);

export const rute = pgTable(
  'rute',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kode: varchar('kode', { length: 30 }).notNull().unique(),
    nama: varchar('nama', { length: 255 }).notNull(),
    deskripsi: text('deskripsi'),
    wilayahId: uuid('wilayah_id').references(() => wilayah.id, { onDelete: 'restrict' }),
    aktif: boolean('aktif').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    wilayahIdx: index('rute_wilayah_idx').on(table.wilayahId),
    aktifIdx: index('rute_aktif_idx').on(table.aktif),
  })
);

export const kendaraan = pgTable(
  'kendaraan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nomorPolisi: varchar('nomor_polisi', { length: 20 }).notNull().unique(),
    jenis: varchar('jenis', { length: 100 }).notNull(),
    kapasitas: integer('kapasitas'),
    aktif: boolean('aktif').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    aktifIdx: index('kendaraan_aktif_idx').on(table.aktif),
  })
);

export const pengangkutan = pgTable(
  'pengangkutan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nomorJadwal: varchar('nomor_jadwal', { length: 30 }).notNull().unique(),
    targetWilayahId: uuid('target_wilayah_id').references(() => wilayah.id, {
      onDelete: 'restrict',
    }),
    tanggal: timestamp('tanggal', { withTimezone: true }).notNull(),
    rute: varchar('rute', { length: 255 }).notNull(),
    petugasIds: uuid('petugas_ids').array().notNull(),
    kendaraan: varchar('kendaraan', { length: 100 }),
    status: pengangkutanStatusEnum('status').notNull().default(PengangkutanStatus.DRAFT),
    catatan: text('catatan'),
    ruteId: uuid('rute_id').references(() => rute.id, { onDelete: 'restrict' }),
    kendaraanId: uuid('kendaraan_id').references(() => kendaraan.id, { onDelete: 'restrict' }),
    petugasLapanganIds: uuid('petugas_lapangan_ids').array().notNull().default([]),
    frekuensi: varchar('frekuensi', { length: 80 }),
    realisasiStatus: pengangkutanRealisasiStatusEnum('realisasi_status'),
    alasanBatal: text('alasan_batal'),
    dokumentasi: jsonb('dokumentasi').$type<StoredDocumentation[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    nomorIdx: uniqueIndex('pengangkutan_nomor_idx').on(table.nomorJadwal),
    tanggalIdx: index('pengangkutan_tanggal_idx').on(table.tanggal),
    statusIdx: index('pengangkutan_status_idx').on(table.status),
    kendaraanJadwalIdx: uniqueIndex('pengangkutan_kendaraan_jadwal_unique')
      .on(table.kendaraanId, sql`date_trunc('hour', ${table.tanggal} AT TIME ZONE 'Asia/Jakarta')`)
      .where(sql`${table.kendaraanId} IS NOT NULL AND ${table.status} <> 'dibatalkan'`),
  })
);

export const petugasLapangan = pgTable(
  'petugas_lapangan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nama: varchar('nama', { length: 255 }).notNull(),
    kontak: varchar('kontak', { length: 50 }),
    wilayahId: uuid('wilayah_id').references(() => wilayah.id, { onDelete: 'set null' }),
    aktif: boolean('aktif').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    wilayahIdx: index('petugas_lapangan_wilayah_idx').on(table.wilayahId),
    aktifIdx: index('petugas_lapangan_aktif_idx').on(table.aktif),
  })
);

export const kendalaOperasional = pgTable(
  'kendala_operasional',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pengangkutanId: uuid('pengangkutan_id').references(() => pengangkutan.id, {
      onDelete: 'set null',
    }),
    wilayahId: uuid('wilayah_id')
      .notNull()
      .references(() => wilayah.id, { onDelete: 'restrict' }),
    judul: varchar('judul', { length: 255 }).notNull(),
    deskripsi: text('deskripsi').notNull(),
    status: kendalaOperasionalStatusEnum('status').notNull().default(KendalaOperasionalStatus.BUKA),
    ditanganiOleh: uuid('ditangani_oleh').references(() => users.id, { onDelete: 'set null' }),
    dibuatOleh: uuid('dibuat_oleh')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    statusWilayahIdx: index('kendala_operasional_status_wilayah_idx').on(
      table.status,
      table.wilayahId
    ),
    pengangkutanIdx: index('kendala_operasional_pengangkutan_idx').on(table.pengangkutanId),
  })
);

export const penyuluhan = pgTable(
  'penyuluhan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nomorKegiatan: varchar('nomor_kegiatan', { length: 30 }).notNull().unique(),
    judul: varchar('judul', { length: 255 }).notNull(),
    deskripsi: text('deskripsi'),
    tanggal: timestamp('tanggal', { withTimezone: true }).notNull(),
    lokasi: varchar('lokasi', { length: 255 }),
    narasumber: varchar('narasumber', { length: 255 }),
    pesertaIds: uuid('peserta_ids').array(),
    jenis: penyuluhanJenisEnum('jenis').notNull().default(PenyuluhanJenis.EDUKASI),
    penanggungJawabId: uuid('penanggung_jawab_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    isPublic: boolean('is_public').notNull().default(false),
    dokumentasi: jsonb('dokumentasi').$type<StoredDocumentation[]>().notNull().default([]),
    status: penyuluhanStatusEnum('status').notNull().default(PenyuluhanStatus.DRAFT),
    catatan: text('catatan'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    nomorIdx: uniqueIndex('penyuluhan_nomor_idx').on(table.nomorKegiatan),
    tanggalIdx: index('penyuluhan_tanggal_idx').on(table.tanggal),
    statusIdx: index('penyuluhan_status_idx').on(table.status),
  })
);

export const kegiatanPeserta = pgTable(
  'kegiatan_peserta',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kegiatanId: uuid('kegiatan_id')
      .notNull()
      .references(() => penyuluhan.id, { onDelete: 'cascade' }),
    pelangganId: uuid('pelanggan_id').references(() => pelanggan.id, { onDelete: 'set null' }),
    nama: varchar('nama', { length: 255 }).notNull(),
    kontak: varchar('kontak', { length: 50 }),
    hadir: boolean('hadir').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    kegiatanIdx: index('kegiatan_peserta_kegiatan_idx').on(table.kegiatanId),
    pelangganIdx: index('kegiatan_peserta_pelanggan_idx').on(table.pelangganId),
    kegiatanPelangganIdx: uniqueIndex('kegiatan_peserta_unique_customer_idx')
      .on(table.kegiatanId, table.pelangganId)
      .where(sql`${table.pelangganId} IS NOT NULL`),
  })
);
export const pengumuman = pgTable(
  'pengumuman',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    judul: varchar('judul', { length: 255 }).notNull(),
    konten: text('konten').notNull(),
    jenis: pengumumanJenisEnum('jenis').notNull().default(PengumumanJenis.UMUM),
    prioritas: integer('prioritas').notNull().default(0),
    dilihatOleh: uuid('dilihat_oleh').array(),
    targetWilayahId: uuid('target_wilayah_id'),
    targetKategoriId: uuid('target_kategori_id'),
    archived: boolean('archived').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(false),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    expiredAt: timestamp('expired_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    jenisIdx: index('pengumuman_jenis_idx').on(table.jenis),
    publishedIdx: index('pengumuman_published_idx').on(table.isPublished, table.publishedAt),
  })
);

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id'),
    action: varchar('action', { length: 100 }).notNull(),
    entity: varchar('entity', { length: 50 }).notNull(),
    entityId: text('entity_id'),
    oldData: text('old_data'),
    newData: text('new_data'),
    ipAddress: varchar('ip_address', { length: 45 }),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userIdx: index('audit_log_user_idx').on(table.userId),
    entityIdx: index('audit_log_entity_idx').on(table.entity, table.entityId),
    actionIdx: index('audit_log_action_idx').on(table.action),
    createdAtIdx: index('audit_log_created_at_idx').on(table.createdAt),
  })
);

export const nomorUrut = pgTable(
  'nomor_urut',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    prefix: varchar('prefix', { length: 10 }).notNull(),
    periode: varchar('periode', { length: 7 }).notNull(),
    lastNumber: integer('last_number').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    prefixPeriodeIdx: uniqueIndex('nomor_urut_prefix_periode_idx').on(table.prefix, table.periode),
  })
);

export const outboxNotifikasi = pgTable(
  'outbox_notifikasi',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    channel: varchar('channel', { length: 20 }).notNull(),
    recipient: varchar('recipient', { length: 255 }).notNull(),
    subject: varchar('subject', { length: 255 }),
    body: text('body').notNull(),
    status: varchar('status', { length: 20 }).notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    statusIdx: index('outbox_notifikasi_status_idx').on(table.status),
    createdAtIdx: index('outbox_notifikasi_created_at_idx').on(table.createdAt),
  })
);

export const settings = pgTable('settings', {
  key: varchar('key', { length: 100 }).primaryKey(),
  value: text('value').notNull(),
  description: text('description'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const periodeKunci = pgTable(
  'periode_kunci',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    periode: varchar('periode', { length: 7 }).notNull().unique(),
    ditutupOleh: uuid('ditutup_oleh').references(() => users.id, { onDelete: 'restrict' }),
    ditutupPada: timestamp('ditutup_pada', { withTimezone: true }),
    dibukaOleh: uuid('dibuka_oleh').references(() => users.id, { onDelete: 'restrict' }),
    dibukaPada: timestamp('dibuka_pada', { withTimezone: true }),
    alasanPembukaan: text('alasan_pembukaan'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    periodeIdx: uniqueIndex('periode_kunci_periode_idx').on(table.periode),
  })
);

export const jobRun = pgTable(
  'job_run',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nama: varchar('nama', { length: 100 }).notNull(),
    periode: varchar('periode', { length: 7 }),
    mulai: timestamp('mulai', { withTimezone: true }).notNull().defaultNow(),
    selesai: timestamp('selesai', { withTimezone: true }),
    status: jobRunStatusEnum('status').notNull().default(JobRunStatus.BERJALAN),
    jumlahDiproses: integer('jumlah_diproses').notNull().default(0),
    catatan: text('catatan'),
  },
  (table) => ({
    namaIdx: index('job_run_nama_idx').on(table.nama, table.mulai),
    statusIdx: index('job_run_status_idx').on(table.status),
  })
);

export const reportExportJob = pgTable(
  'report_export_job',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    format: varchar('format', { length: 10 }).notNull(),
    filters: jsonb('filters')
      .$type<{ periode: string; tanggalMulai: string; tanggalSelesai: string }>()
      .notNull(),
    status: varchar('status', { length: 20 }).notNull().default('queued'),
    storageKey: text('storage_key'),
    filename: varchar('filename', { length: 255 }),
    contentType: varchar('content_type', { length: 120 }),
    rowCount: integer('row_count').notNull().default(0),
    error: text('error'),
    attempts: integer('attempts').notNull().default(0),
    requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
    startedAt: timestamp('started_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    userRequestedIdx: index('report_export_job_user_requested_idx').on(
      table.userId,
      table.requestedAt
    ),
    statusRequestedIdx: index('report_export_job_status_requested_idx').on(
      table.status,
      table.requestedAt
    ),
    expiresIdx: index('report_export_job_expires_idx')
      .on(table.expiresAt)
      .where(sql`${table.expiresAt} IS NOT NULL`),
    formatCheck: check(
      'report_export_job_format_check',
      sql`${table.format} IN ('csv', 'pdf', 'xlsx')`
    ),
    statusCheck: check(
      'report_export_job_status_check',
      sql`${table.status} IN ('queued', 'processing', 'completed', 'failed', 'expired')`
    ),
    rowCountCheck: check('report_export_job_row_count_check', sql`${table.rowCount} >= 0`),
    attemptsCheck: check('report_export_job_attempts_check', sql`${table.attempts} >= 0`),
  })
);

export const reportExportRateLimit = pgTable(
  'report_export_rate_limit',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    windowStartedAt: timestamp('window_started_at', { withTimezone: true }).notNull(),
    requestCount: integer('request_count').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    requestCountCheck: check(
      'report_export_rate_limit_count_check',
      sql`${table.requestCount} >= 1`
    ),
  })
);

export const permintaanPersetujuan = pgTable(
  'permintaan_persetujuan',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    jenis: varchar('jenis', { length: 50 }).notNull(),
    payload: text('payload').notNull(),
    diajukanOleh: uuid('diajukan_oleh')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    status: permintaanPersetujuanStatusEnum('status')
      .notNull()
      .default(PermintaanPersetujuanStatus.MENUNGGU),
    diputuskanOleh: uuid('diputuskan_oleh').references(() => users.id, { onDelete: 'restrict' }),
    diputuskanPada: timestamp('diputuskan_pada', { withTimezone: true }),
    alasan: text('alasan'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    statusIdx: index('permintaan_persetujuan_status_idx').on(table.status),
    jenisIdx: index('permintaan_persetujuan_jenis_idx').on(table.jenis),
    diajukanIdx: index('permintaan_persetujuan_diajukan_idx').on(table.diajukanOleh),
  })
);

export const loginAttempt = pgTable(
  'login_attempt',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    gagal: integer('gagal').notNull().default(0),
    jendelaMulai: timestamp('jendela_mulai', { withTimezone: true }).notNull().defaultNow(),
    terkunciSampai: timestamp('terkunci_sampai', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    emailIdx: uniqueIndex('login_attempt_email_idx').on(table.email),
  })
);

export const userInvitation = pgTable(
  'user_invitation',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull(),
    role: userRoleEnum('role').notNull(),
    wilayahId: uuid('wilayah_id').references(() => wilayah.id, { onDelete: 'set null' }),
    pelangganId: uuid('pelanggan_id').references(() => pelanggan.id, { onDelete: 'set null' }),
    tokenHash: varchar('token_hash', { length: 255 }).notNull().unique(),
    invitedBy: uuid('invited_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    emailIdx: index('user_invitation_email_idx').on(table.email),
    tokenHashIdx: uniqueIndex('user_invitation_token_hash_idx').on(table.tokenHash),
    expiresIdx: index('user_invitation_expires_idx').on(table.expiresAt),
    acceptedIdx: index('user_invitation_accepted_idx').on(table.acceptedAt),
    pendingPelangganIdx: uniqueIndex('user_invitation_pending_pelanggan_idx')
      .on(table.pelangganId)
      .where(sql`${table.acceptedAt} IS NULL AND ${table.pelangganId} IS NOT NULL`),
  })
);

export const userRegistrationRequest = pgTable(
  'user_registration_request',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    pelangganId: uuid('pelanggan_id').references(() => pelanggan.id, { onDelete: 'restrict' }),
    nomorPelanggan: varchar('nomor_pelanggan', { length: 20 }),
    kategoriId: uuid('kategori_id').references(() => kategori.id, { onDelete: 'set null' }),
    status: pendaftaranWargaStatusEnum('status').notNull().default(PendaftaranWargaStatus.PENDING),
    reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  },
  (table) => ({
    userIdx: index('user_registration_request_user_idx').on(table.userId),
    statusIdx: index('user_registration_request_status_idx').on(table.status),
    pendingCustomerIdx: uniqueIndex('user_registration_request_pending_customer_idx')
      .on(table.pelangganId)
      .where(sql`${table.status} = 'pending'`),
    pendingUserIdx: uniqueIndex('user_registration_request_pending_user_idx')
      .on(table.userId)
      .where(sql`${table.status} = 'pending' AND ${table.userId} IS NOT NULL`),
    reviewFieldsCheck: check(
      'user_registration_review_fields_check',
      sql`(${table.status} = 'pending' AND ${table.userId} IS NOT NULL AND ${table.reviewedBy} IS NULL AND ${table.reviewedAt} IS NULL) OR (${table.status} = 'approved' AND ${table.userId} IS NOT NULL AND ${table.reviewedBy} IS NOT NULL AND ${table.reviewedAt} IS NOT NULL) OR (${table.status} = 'rejected' AND ${table.userId} IS NULL AND ${table.reviewedBy} IS NOT NULL AND ${table.reviewedAt} IS NOT NULL)`
    ),
  })
);

export const registrationAttempt = pgTable(
  'registration_attempt',
  {
    customerKeyHash: varchar('customer_key_hash', { length: 64 }).primaryKey(),
    attempts: integer('attempts').notNull().default(0),
    windowStartedAt: timestamp('window_started_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    windowStartedAtIdx: index('registration_attempt_window_started_idx').on(table.windowStartedAt),
    attemptsCheck: check('registration_attempt_count_check', sql`${table.attempts} >= 0`),
  })
);

export const usersRelations = relations(users, ({ one, many: _many }) => ({
  wilayah: one(wilayah, { fields: [users.wilayahId], references: [wilayah.id] }),
  linkedPelanggan: one(pelanggan, {
    fields: [users.id],
    references: [pelanggan.userId],
    relationName: 'accountLink',
  }),
  verifiedPelanggan: _many(pelanggan, { relationName: 'verifiedBy' }),
  approvedTarif: _many(tarif, { relationName: 'approvedBy' }),
  cancelledTagihan: _many(tagihan, { relationName: 'cancelledBy' }),
  cancelledPembayaran: _many(pembayaran, { relationName: 'cancelledBy' }),
  recordedPembayaran: _many(pembayaran, { relationName: 'recordedBy' }),
  tunggakanAssigned: _many(tunggakan, { relationName: 'assignedTo' }),
  setoranVerified: _many(setoran, { relationName: 'verifiedBy' }),
  kasClosed: _many(bukuKas, { relationName: 'closedBy' }),
  kasOpened: _many(bukuKas, { relationName: 'openedBy' }),
  keluhanHandled: _many(keluhan, { relationName: 'handledBy' }),
  auditLogs: _many(auditLog),
}));

export const wilayahRelations = relations(wilayah, ({ one, many: _many }) => ({
  parent: one(wilayah, {
    fields: [wilayah.parentId],
    references: [wilayah.id],
    relationName: 'children',
  }),
  children: _many(wilayah, { relationName: 'children' }),
  users: _many(users),
  pelanggan: _many(pelanggan),
}));

export const kategoriRelations = relations(kategori, ({ many: _many }) => ({
  pelanggan: _many(pelanggan),
  tarif: _many(tarif),
}));

export const pelangganRelations = relations(pelanggan, ({ one, many: _many }) => ({
  wilayah: one(wilayah, { fields: [pelanggan.wilayahId], references: [wilayah.id] }),
  kategori: one(kategori, { fields: [pelanggan.kategoriId], references: [kategori.id] }),
  user: one(users, {
    fields: [pelanggan.userId],
    references: [users.id],
    relationName: 'accountLink',
  }),
  verifiedBy: one(users, {
    fields: [pelanggan.verifiedBy],
    references: [users.id],
    relationName: 'verifiedBy',
  }),
  tagihan: _many(tagihan),
  pembayaran: _many(pembayaran),
  tunggakan: _many(tunggakan),
  keluhan: _many(keluhan),
}));

export const tarifRelations = relations(tarif, ({ one, many: _many }) => ({
  kategori: one(kategori, { fields: [tarif.kategoriId], references: [kategori.id] }),
  approvedBy: one(users, {
    fields: [tarif.approvedBy],
    references: [users.id],
    relationName: 'approvedBy',
  }),
  tagihan: _many(tagihan),
}));

export const tagihanRelations = relations(tagihan, ({ one, many: _many }) => ({
  pelanggan: one(pelanggan, { fields: [tagihan.pelangganId], references: [pelanggan.id] }),
  tarif: one(tarif, { fields: [tagihan.tarifId], references: [tarif.id] }),
  cancelledBy: one(users, {
    fields: [tagihan.dibatalkanOleh],
    references: [users.id],
    relationName: 'cancelledBy',
  }),
  pembayaran: _many(pembayaran),
  allocations: _many(pembayaranAlokasi),
  historicalBalance: one(tagihanSaldoHistoris, {
    fields: [tagihan.id],
    references: [tagihanSaldoHistoris.tagihanId],
  }),
}));

export const pembayaranRelations = relations(pembayaran, ({ one, many: _many }) => ({
  tagihan: one(tagihan, { fields: [pembayaran.tagihanId], references: [tagihan.id] }),
  pelanggan: one(pelanggan, { fields: [pembayaran.pelangganId], references: [pelanggan.id] }),
  recordedBy: one(users, {
    fields: [pembayaran.dicatatOleh],
    references: [users.id],
    relationName: 'recordedBy',
  }),
  cancelledBy: one(users, {
    fields: [pembayaran.dibatalkanOleh],
    references: [users.id],
    relationName: 'cancelledBy',
  }),
  originalPayment: one(pembayaran, {
    fields: [pembayaran.pembayaranAsliId],
    references: [pembayaran.id],
    relationName: 'reversal',
  }),
  reversal: one(pembayaran, {
    fields: [pembayaran.pembayaranAsliId],
    references: [pembayaran.id],
    relationName: 'reversal',
  }),
  setoranDetail: _many(setoranDetail),
  setoranPembayaran: _many(setoranPembayaran),
  allocations: _many(pembayaranAlokasi),
  allocationReversals: _many(pembayaranAlokasiReversal),
}));

export const pembayaranAlokasiRelations = relations(pembayaranAlokasi, ({ one, many: _many }) => ({
  pembayaran: one(pembayaran, {
    fields: [pembayaranAlokasi.pembayaranId],
    references: [pembayaran.id],
  }),
  tagihan: one(tagihan, {
    fields: [pembayaranAlokasi.tagihanId],
    references: [tagihan.id],
  }),
  reversals: _many(pembayaranAlokasiReversal),
}));

export const pembayaranAlokasiReversalRelations = relations(
  pembayaranAlokasiReversal,
  ({ one }) => ({
    allocation: one(pembayaranAlokasi, {
      fields: [pembayaranAlokasiReversal.pembayaranAlokasiId],
      references: [pembayaranAlokasi.id],
    }),
    pembayaran: one(pembayaran, {
      fields: [pembayaranAlokasiReversal.pembayaranId],
      references: [pembayaran.id],
    }),
    tagihan: one(tagihan, {
      fields: [pembayaranAlokasiReversal.tagihanId],
      references: [tagihan.id],
    }),
  })
);

export const tagihanSaldoHistorisRelations = relations(tagihanSaldoHistoris, ({ one }) => ({
  tagihan: one(tagihan, {
    fields: [tagihanSaldoHistoris.tagihanId],
    references: [tagihan.id],
  }),
}));

export const tunggakanRelations = relations(tunggakan, ({ one, many: _many }) => ({
  pelanggan: one(pelanggan, { fields: [tunggakan.pelangganId], references: [pelanggan.id] }),
  assignedTo: one(users, {
    fields: [tunggakan.ditagihOleh],
    references: [users.id],
    relationName: 'assignedTo',
  }),
}));

export const setoranRelations = relations(setoran, ({ one, many: _many }) => ({
  petugas: one(users, { fields: [setoran.petugasId], references: [users.id] }),
  verifiedBy: one(users, {
    fields: [setoran.diverifikasiOleh],
    references: [users.id],
    relationName: 'verifiedBy',
  }),
  details: _many(setoranDetail),
  payments: _many(setoranPembayaran),
}));

export const setoranDetailRelations = relations(setoranDetail, ({ one }) => ({
  setoran: one(setoran, { fields: [setoranDetail.setoranId], references: [setoran.id] }),
  pembayaran: one(pembayaran, {
    fields: [setoranDetail.pembayaranId],
    references: [pembayaran.id],
  }),
}));

export const setoranPembayaranRelations = relations(setoranPembayaran, ({ one }) => ({
  setoran: one(setoran, { fields: [setoranPembayaran.setoranId], references: [setoran.id] }),
  pembayaran: one(pembayaran, {
    fields: [setoranPembayaran.pembayaranId],
    references: [pembayaran.id],
  }),
}));

export const bukuKasRelations = relations(bukuKas, ({ one, many: _many }) => ({
  closedBy: one(users, {
    fields: [bukuKas.ditutupOleh],
    references: [users.id],
    relationName: 'closedBy',
  }),
  openedBy: one(users, {
    fields: [bukuKas.dibukaOleh],
    references: [users.id],
    relationName: 'openedBy',
  }),
  transaksi: _many(kasTransaksi),
}));

export const kasTransaksiRelations = relations(kasTransaksi, ({ one }) => ({
  bukuKas: one(bukuKas, { fields: [kasTransaksi.bukuKasId], references: [bukuKas.id] }),
}));

export const keluhanRelations = relations(keluhan, ({ one }) => ({
  pelanggan: one(pelanggan, { fields: [keluhan.pelangganId], references: [pelanggan.id] }),
  handledBy: one(users, {
    fields: [keluhan.ditanganiOleh],
    references: [users.id],
    relationName: 'handledBy',
  }),
}));

export const pengangkutanRelations = relations(pengangkutan, ({ one, many: _many }) => ({
  petugas: _many(users, { relationName: 'pengangkutanPetugas' }),
  rute: one(rute, { fields: [pengangkutan.ruteId], references: [rute.id] }),
  kendaraan: one(kendaraan, {
    fields: [pengangkutan.kendaraanId],
    references: [kendaraan.id],
  }),
  kendala: _many(kendalaOperasional),
}));

export const penyuluhanRelations = relations(penyuluhan, ({ one, many: _many }) => ({
  penanggungJawab: one(users, {
    fields: [penyuluhan.penanggungJawabId],
    references: [users.id],
  }),
  peserta: _many(kegiatanPeserta),
}));

export const kegiatanPesertaRelations = relations(kegiatanPeserta, ({ one }) => ({
  kegiatan: one(penyuluhan, {
    fields: [kegiatanPeserta.kegiatanId],
    references: [penyuluhan.id],
  }),
  pelanggan: one(pelanggan, {
    fields: [kegiatanPeserta.pelangganId],
    references: [pelanggan.id],
  }),
}));

export const kendalaOperasionalRelations = relations(kendalaOperasional, ({ one }) => ({
  pengangkutan: one(pengangkutan, {
    fields: [kendalaOperasional.pengangkutanId],
    references: [pengangkutan.id],
  }),
  wilayah: one(wilayah, {
    fields: [kendalaOperasional.wilayahId],
    references: [wilayah.id],
  }),
  assignedTo: one(users, {
    fields: [kendalaOperasional.ditanganiOleh],
    references: [users.id],
    relationName: 'kendalaAssignedTo',
  }),
  createdBy: one(users, {
    fields: [kendalaOperasional.dibuatOleh],
    references: [users.id],
    relationName: 'kendalaCreatedBy',
  }),
}));
