import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import { Pool } from 'pg';

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://e_resik:e_resik_password@localhost:5432/e_resik_teluk',
  max: 1,
});

const schemaSQL = `
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enums (idempotent)
DO $$ BEGIN CREATE TYPE user_role AS ENUM ('SUPER_ADMIN', 'ADMIN', 'PETUGAS', 'WARGA'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE pelanggan_status AS ENUM ('AKTIF', 'NONAKTIF', 'MENUNGGU_VERIFIKASI'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE tarif_status AS ENUM ('DRAFT', 'DISETUJUI', 'DITOLAK', 'TIDAK_BERLAKU'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE tagihan_status AS ENUM ('BELUM_BAYAR', 'LUNAS', 'DIBATALKAN', 'MENUNGGU_PELUNASAN'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE pembayaran_metode AS ENUM ('TUNAI', 'TRANSFER', 'QRIS', 'VA'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE tunggakan_status AS ENUM ('TERBUKA', 'DITAGIH', 'SEDANG_BAYAR', 'LUNAS', 'DIBATALKAN'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE setoran_status AS ENUM ('MENUNGGU', 'DIVERIFIKASI', 'DITOLAK', 'DISETOR'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE buku_kas_status AS ENUM ('DRAFT', 'DITUTUP', 'DIBUKA'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE keluhan_status AS ENUM ('BARU', 'DIPROSES', 'SELESAI', 'DITOLAK'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE pengumuman_jenis AS ENUM ('UMUM', 'PENGUMUMAN_TAGIHAN', 'PENGUMUMAN_PEMBAYARAN', 'PENGUMUMAN_SISTEM'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE pengangkutan_status AS ENUM ('DIRENCANAKAN', 'SEDANG_BERJALAN', 'SELESAI', 'DIBATALKAN'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE penyuluhan_status AS ENUM ('DIRENCANAKAN', 'SEDANG_BERJALAN', 'SELESAI', 'DIBATALKAN'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE notifikasi_status AS ENUM ('MENUNGGU', 'TERKIRIM', 'GAGAL'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE notifikasi_channel AS ENUM ('EMAIL', 'WHATSAPP', 'IN_APP'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE periode_kunci_status AS ENUM ('TERBUKA', 'TERKUNCI'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Tables
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  image TEXT,
  password_hash VARCHAR(255),
  role user_role NOT NULL DEFAULT 'WARGA',
  nik_encrypted TEXT,
  nik_iv VARCHAR(88),
  nik_auth_tag VARCHAR(88),
  nik_key_version INTEGER DEFAULT 1,
  phone VARCHAR(20),
  address TEXT,
  rt VARCHAR(10),
  rw VARCHAR(10),
  wilayah_id UUID,
  is_active BOOLEAN NOT NULL DEFAULT true,
  email_verified BOOLEAN NOT NULL DEFAULT false,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token VARCHAR(255) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS verification_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  identifier VARCHAR(255) NOT NULL,
  token VARCHAR(255) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS wilayah (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  kode VARCHAR(20) NOT NULL UNIQUE,
  nama VARCHAR(100) NOT NULL,
  parent_id UUID REFERENCES wilayah(id) ON DELETE SET NULL,
  level INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kategori (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  kode VARCHAR(20) NOT NULL UNIQUE,
  nama VARCHAR(100) NOT NULL,
  deskripsi TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pelanggan (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nomor_pelanggan VARCHAR(30) NOT NULL UNIQUE,
  nama VARCHAR(255) NOT NULL,
  nik_encrypted TEXT NOT NULL,
  nik_iv TEXT NOT NULL,
  nik_auth_tag TEXT NOT NULL,
  nik_key_version INTEGER NOT NULL DEFAULT 1,
  alamat TEXT NOT NULL,
  rt VARCHAR(10) NOT NULL,
  rw VARCHAR(10) NOT NULL,
  wilayah_id UUID NOT NULL REFERENCES wilayah(id) ON DELETE RESTRICT,
  kategori_id UUID NOT NULL REFERENCES kategori(id) ON DELETE RESTRICT,
  status pelanggan_status NOT NULL DEFAULT 'MENUNGGU_VERIFIKASI',
  no_telp VARCHAR(20),
  email VARCHAR(255),
  verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tarif (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  kode VARCHAR(20) NOT NULL UNIQUE,
  nama VARCHAR(100) NOT NULL,
  kategori_id UUID NOT NULL REFERENCES kategori(id) ON DELETE RESTRICT,
  nominal BIGINT NOT NULL,
  status tarif_status NOT NULL DEFAULT 'DRAFT',
  berlaku_mulai TIMESTAMPTZ NOT NULL,
  berlaku_sampai TIMESTAMPTZ,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  catatan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tagihan (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nomor_tagihan VARCHAR(30) NOT NULL UNIQUE,
  pelanggan_id UUID NOT NULL REFERENCES pelanggan(id) ON DELETE RESTRICT,
  tarif_id UUID NOT NULL REFERENCES tarif(id) ON DELETE RESTRICT,
  periode VARCHAR(7) NOT NULL,
  nominal BIGINT NOT NULL,
  dibayar BIGINT NOT NULL DEFAULT 0,
  status tagihan_status NOT NULL DEFAULT 'BELUM_BAYAR',
  jatuh_tempo TIMESTAMPTZ NOT NULL,
  diterbitkan_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  dibatalkan_pada TIMESTAMPTZ,
  dibatalkan_oleh UUID REFERENCES users(id) ON DELETE SET NULL,
  alasan_pembatalan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pembayaran (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nomor_pembayaran VARCHAR(30) NOT NULL UNIQUE,
  tagihan_id UUID NOT NULL REFERENCES tagihan(id) ON DELETE RESTRICT,
  pelanggan_id UUID NOT NULL REFERENCES pelanggan(id) ON DELETE RESTRICT,
  nominal BIGINT NOT NULL,
  metode pembayaran_metode NOT NULL DEFAULT 'TUNAI',
  referensi VARCHAR(100),
  idempotency_key VARCHAR(100) NOT NULL UNIQUE,
  dicatat_oleh UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  dicatat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  dibatalkan_pada TIMESTAMPTZ,
  dibatalkan_oleh UUID REFERENCES users(id) ON DELETE SET NULL,
  alasan_pembatalan TEXT,
  pembayaran_asli_id UUID REFERENCES pembayaran(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tunggakan (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nomor_tunggakan VARCHAR(30) NOT NULL UNIQUE,
  pelanggan_id UUID NOT NULL REFERENCES pelanggan(id) ON DELETE RESTRICT,
  tagihan_ids UUID[] NOT NULL,
  total_nominal BIGINT NOT NULL,
  status tunggakan_status NOT NULL DEFAULT 'TERBUKA',
  ditagih_oleh UUID REFERENCES users(id) ON DELETE SET NULL,
  ditagih_pada TIMESTAMPTZ,
  lunas_pada TIMESTAMPTZ,
  catatan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS setoran (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nomor_setoran VARCHAR(30) NOT NULL UNIQUE,
  petugas_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  periode VARCHAR(7) NOT NULL,
  total_nominal BIGINT NOT NULL,
  status setoran_status NOT NULL DEFAULT 'MENUNGGU',
  disetor_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  diverifikasi_oleh UUID REFERENCES users(id) ON DELETE SET NULL,
  diverifikasi_pada TIMESTAMPTZ,
  catatan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS setoran_detail (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  setoran_id UUID NOT NULL REFERENCES setoran(id) ON DELETE CASCADE,
  pembayaran_id UUID NOT NULL REFERENCES pembayaran(id) ON DELETE RESTRICT,
  nominal BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS buku_kas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  periode VARCHAR(7) NOT NULL UNIQUE,
  saldo_awal BIGINT NOT NULL DEFAULT 0,
  total_pemasukan BIGINT NOT NULL DEFAULT 0,
  total_pengeluaran BIGINT NOT NULL DEFAULT 0,
  saldo_akhir BIGINT NOT NULL DEFAULT 0,
  status buku_kas_status NOT NULL DEFAULT 'DRAFT',
  ditutup_oleh UUID REFERENCES users(id) ON DELETE SET NULL,
  ditutup_pada TIMESTAMPTZ,
  dibuka_oleh UUID REFERENCES users(id) ON DELETE SET NULL,
  dibuka_pada TIMESTAMPTZ,
  catatan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kas_transaksi (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  buku_kas_id UUID NOT NULL REFERENCES buku_kas(id) ON DELETE CASCADE,
  jenis VARCHAR(20) NOT NULL,
  nominal BIGINT NOT NULL,
  keterangan TEXT NOT NULL,
  referensi_id UUID,
  referensi_tipe VARCHAR(50),
  dicatat_oleh UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  dicatat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS keluhan (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nomor_tiket VARCHAR(30) NOT NULL UNIQUE,
  pelanggan_id UUID NOT NULL REFERENCES pelanggan(id) ON DELETE RESTRICT,
  judul VARCHAR(255) NOT NULL,
  deskripsi TEXT NOT NULL,
  status keluhan_status NOT NULL DEFAULT 'BARU',
  ditangani_oleh UUID REFERENCES users(id) ON DELETE SET NULL,
  ditangani_pada TIMESTAMPTZ,
  selesai_pada TIMESTAMPTZ,
  catatan_penanganan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pengumuman (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  judul VARCHAR(255) NOT NULL,
  konten TEXT NOT NULL,
  jenis pengumuman_jenis NOT NULL DEFAULT 'UMUM',
  prioritas INTEGER NOT NULL DEFAULT 0,
  diterbitkan_oleh UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  diterbitkan_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  berlaku_mulai TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  berlaku_sampai TIMESTAMPTZ,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pengangkutan (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nomor_pengangkutan VARCHAR(30) NOT NULL UNIQUE,
  tanggal TIMESTAMPTZ NOT NULL,
  rute TEXT NOT NULL,
  volume_estimasi BIGINT,
  status pengangkutan_status NOT NULL DEFAULT 'DIRENCANAKAN',
  petugas_ids UUID[] NOT NULL DEFAULT '{}',
  catatan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS penyuluhan (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nomor_penyuluhan VARCHAR(30) NOT NULL UNIQUE,
  judul VARCHAR(255) NOT NULL,
  deskripsi TEXT,
  tanggal TIMESTAMPTZ NOT NULL,
  lokasi VARCHAR(255),
  status penyuluhan_status NOT NULL DEFAULT 'DIRENCANAKAN',
  narasumber_id UUID REFERENCES users(id) ON DELETE SET NULL,
  peserta_ids UUID[] NOT NULL DEFAULT '{}',
  catatan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS outbox_notifikasi (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  channel notifikasi_channel NOT NULL,
  recipient VARCHAR(255) NOT NULL,
  subject VARCHAR(255),
  body TEXT NOT NULL,
  status notifikasi_status NOT NULL DEFAULT 'MENUNGGU',
  payload JSONB,
  error_message TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  scheduled_for TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(100) NOT NULL,
  entity_id UUID NOT NULL,
  old_data JSONB,
  new_data JSONB,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  key VARCHAR(100) NOT NULL UNIQUE,
  value TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nomor_urut (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  prefix VARCHAR(10) NOT NULL,
  period VARCHAR(7) NOT NULL,
  last_number INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(prefix, period)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_is_active ON users(is_active);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_verification_tokens_identifier ON verification_tokens(identifier);
CREATE INDEX IF NOT EXISTS idx_verification_tokens_token ON verification_tokens(token);
CREATE INDEX IF NOT EXISTS idx_wilayah_parent_id ON wilayah(parent_id);
CREATE INDEX IF NOT EXISTS idx_wilayah_level ON wilayah(level);
CREATE INDEX IF NOT EXISTS idx_wilayah_is_active ON wilayah(is_active);
CREATE INDEX IF NOT EXISTS idx_kategori_kode ON kategori(kode);
CREATE INDEX IF NOT EXISTS idx_kategori_is_active ON kategori(is_active);
CREATE INDEX IF NOT EXISTS idx_pelanggan_nomor_pelanggan ON pelanggan(nomor_pelanggan);
CREATE INDEX IF NOT EXISTS idx_pelanggan_wilayah_id ON pelanggan(wilayah_id);
CREATE INDEX IF NOT EXISTS idx_pelanggan_kategori_id ON pelanggan(kategori_id);
CREATE INDEX IF NOT EXISTS idx_pelanggan_status ON pelanggan(status);
CREATE INDEX IF NOT EXISTS idx_tarif_kode ON tarif(kode);
CREATE INDEX IF NOT EXISTS idx_tarif_kategori_id ON tarif(kategori_id);
CREATE INDEX IF NOT EXISTS idx_tarif_status ON tarif(status);
CREATE INDEX IF NOT EXISTS idx_tarif_berlaku ON tarif(berlaku_mulai, berlaku_sampai);
CREATE INDEX IF NOT EXISTS idx_tagihan_nomor_tagihan ON tagihan(nomor_tagihan);
CREATE INDEX IF NOT EXISTS idx_tagihan_pelanggan_id ON tagihan(pelanggan_id);
CREATE INDEX IF NOT EXISTS idx_tagihan_tarif_id ON tagihan(tarif_id);
CREATE INDEX IF NOT EXISTS idx_tagihan_periode ON tagihan(periode);
CREATE INDEX IF NOT EXISTS idx_tagihan_status ON tagihan(status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tagihan_pelanggan_periode ON tagihan(pelanggan_id, periode);
CREATE INDEX IF NOT EXISTS idx_pembayaran_nomor_pembayaran ON pembayaran(nomor_pembayaran);
CREATE INDEX IF NOT EXISTS idx_pembayaran_tagihan_id ON pembayaran(tagihan_id);
CREATE INDEX IF NOT EXISTS idx_pembayaran_pelanggan_id ON pembayaran(pelanggan_id);
CREATE INDEX IF NOT EXISTS idx_pembayaran_idempotency_key ON pembayaran(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_pembayaran_dicatat_oleh ON pembayaran(dicatat_oleh);
CREATE INDEX IF NOT EXISTS idx_pembayaran_asli_id ON pembayaran(pembayaran_asli_id);
CREATE INDEX IF NOT EXISTS idx_tunggakan_nomor_tunggakan ON tunggakan(nomor_tunggakan);
CREATE INDEX IF NOT EXISTS idx_tunggakan_pelanggan_id ON tunggakan(pelanggan_id);
CREATE INDEX IF NOT EXISTS idx_tunggakan_status ON tunggakan(status);
CREATE INDEX IF NOT EXISTS idx_setoran_nomor_setoran ON setoran(nomor_setoran);
CREATE INDEX IF NOT EXISTS idx_setoran_petugas_id ON setoran(petugas_id);
CREATE INDEX IF NOT EXISTS idx_setoran_periode ON setoran(periode);
CREATE INDEX IF NOT EXISTS idx_setoran_status ON setoran(status);
CREATE INDEX IF NOT EXISTS idx_setoran_detail_setoran_id ON setoran_detail(setoran_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_setoran_detail_pembayaran_id ON setoran_detail(pembayaran_id);
CREATE INDEX IF NOT EXISTS idx_buku_kas_periode ON buku_kas(periode);
CREATE INDEX IF NOT EXISTS idx_buku_kas_status ON buku_kas(status);
CREATE INDEX IF NOT EXISTS idx_kas_transaksi_buku_kas_id ON kas_transaksi(buku_kas_id);
CREATE INDEX IF NOT EXISTS idx_kas_transaksi_referensi ON kas_transaksi(referensi_id, referensi_tipe);
CREATE INDEX IF NOT EXISTS idx_keluhan_nomor_tiket ON keluhan(nomor_tiket);
CREATE INDEX IF NOT EXISTS idx_keluhan_pelanggan_id ON keluhan(pelanggan_id);
CREATE INDEX IF NOT EXISTS idx_keluhan_status ON keluhan(status);
CREATE INDEX IF NOT EXISTS idx_pengumuman_is_published ON pengumuman(is_published);
CREATE INDEX IF NOT EXISTS idx_pengumuman_berlaku ON pengumuman(berlaku_mulai, berlaku_sampai);
CREATE INDEX IF NOT EXISTS idx_pengangkutan_nomor_pengangkutan ON pengangkutan(nomor_pengangkutan);
CREATE INDEX IF NOT EXISTS idx_pengangkutan_status ON pengangkutan(status);
CREATE INDEX IF NOT EXISTS idx_penyuluhan_nomor_penyuluhan ON penyuluhan(nomor_penyuluhan);
CREATE INDEX IF NOT EXISTS idx_penyuluhan_status ON penyuluhan(status);
CREATE INDEX IF NOT EXISTS idx_outbox_notifikasi_status ON outbox_notifikasi(status);
CREATE INDEX IF NOT EXISTS idx_outbox_notifikasi_scheduled_for ON outbox_notifikasi(scheduled_for);
CREATE INDEX IF NOT EXISTS idx_audit_log_user_id ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_entity ON audit_log(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON audit_log(created_at);
CREATE INDEX IF NOT EXISTS idx_settings_key ON settings(key);
CREATE INDEX IF NOT EXISTS idx_nomor_urut_prefix_period ON nomor_urut(prefix, period);
`;

async function initDatabase() {
  const client = await pool.connect();
  try {
    console.log('🔧 Creating database schema...');
    await client.query(schemaSQL);
    console.log('✅ Database schema created successfully!');
  } catch (error) {
    console.error('❌ Error creating schema:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

initDatabase().catch(() => process.exit(1));
