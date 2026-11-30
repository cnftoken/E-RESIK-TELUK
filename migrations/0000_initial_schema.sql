-- E-RESIK-TELUK baseline schema; aligned to src/db/schema/index.ts and src/lib/domain/index.ts.
-- Intended for a verified empty database. scripts/migrate.ts refuses untracked existing app schemas.
DO $$ BEGIN CREATE TYPE user_role AS ENUM ('super_admin','admin','petugas','warga'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE pelanggan_status AS ENUM ('aktif','nonaktif','menunggu_verifikasi'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE tarif_status AS ENUM ('draft','menunggu_persetujuan','disetujui','ditolak','tidak_aktif'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE tagihan_status AS ENUM ('belum_bayar','sebagian','lunas','dibatalkan'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE pembayaran_metode AS ENUM ('tunai','transfer','qris'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE tunggakan_status AS ENUM ('terbuka','dalam_penagihan','lunas','dibatalakan'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE setoran_status AS ENUM ('menunggu','diterima','selisih','ditolak'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE buku_kas_status AS ENUM ('draft','ditutup','dibuka_kembali'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE keluhan_status AS ENUM ('baru','diproses','selesai','ditolak'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE pengumuman_jenis AS ENUM ('umum','pengangkutan','penyuluhan','tagihan'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE pengangkutan_status AS ENUM ('draft','dipublikasikan','selesai','dibatalakan'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE penyuluhan_status AS ENUM ('draft','terjadwal','selesai','dibatalakan'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email varchar(255) NOT NULL UNIQUE, name varchar(255) NOT NULL,
 image text, password_hash varchar(255), role user_role NOT NULL DEFAULT 'warga', nik_encrypted text,
 nik_iv varchar(88), nik_auth_tag varchar(88), nik_key_version integer DEFAULT 1, phone varchar(20), address text,
 rt varchar(10), rw varchar(10), wilayah_id uuid, is_active boolean NOT NULL DEFAULT true,
 email_verified boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_idx ON users(email);
CREATE INDEX IF NOT EXISTS users_role_idx ON users(role);
CREATE INDEX IF NOT EXISTS users_wilayah_idx ON users(wilayah_id);

CREATE TABLE IF NOT EXISTS sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 token varchar(255) NOT NULL UNIQUE, expires_at timestamptz NOT NULL, ip_address varchar(45), user_agent text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS sessions_token_idx ON sessions(token);

CREATE TABLE IF NOT EXISTS accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 account_id varchar(255) NOT NULL, provider_id varchar(255) NOT NULL, access_token text, refresh_token text,
 id_token text, access_token_expires_at timestamptz, refresh_token_expires_at timestamptz, scope varchar(255),
 password varchar(255), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS accounts_user_id_idx ON accounts(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS accounts_provider_account_idx ON accounts(provider_id, account_id);

CREATE TABLE IF NOT EXISTS verifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), identifier varchar(255) NOT NULL, value varchar(255) NOT NULL,
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS verifications_identifier_idx ON verifications(identifier);

CREATE TABLE IF NOT EXISTS wilayah (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kode varchar(50) NOT NULL UNIQUE, nama varchar(100) NOT NULL,
 parent_id uuid, level integer NOT NULL DEFAULT 1, is_active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS wilayah_kode_idx ON wilayah(kode);
CREATE INDEX IF NOT EXISTS wilayah_parent_idx ON wilayah(parent_id);

CREATE TABLE IF NOT EXISTS kategori (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kode varchar(20) NOT NULL UNIQUE, nama varchar(100) NOT NULL,
 deskripsi text, is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS kategori_kode_idx ON kategori(kode);

CREATE TABLE IF NOT EXISTS pelanggan (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nomor_pelanggan varchar(20) NOT NULL UNIQUE, nama varchar(255) NOT NULL,
 nik_encrypted text NOT NULL, nik_iv varchar(88) NOT NULL, nik_auth_tag varchar(88) NOT NULL,
 nik_key_version integer NOT NULL DEFAULT 1, alamat text NOT NULL, rt varchar(10) NOT NULL, rw varchar(10) NOT NULL,
 wilayah_id uuid NOT NULL, kategori_id uuid NOT NULL, status pelanggan_status NOT NULL DEFAULT 'menunggu_verifikasi',
 no_telp varchar(20), email varchar(255), tanggal_daftar timestamptz NOT NULL DEFAULT now(), verified_at timestamptz,
 verified_by uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS pelanggan_nomor_idx ON pelanggan(nomor_pelanggan);
CREATE INDEX IF NOT EXISTS pelanggan_wilayah_idx ON pelanggan(wilayah_id);
CREATE INDEX IF NOT EXISTS pelanggan_kategori_idx ON pelanggan(kategori_id);
CREATE INDEX IF NOT EXISTS pelanggan_status_idx ON pelanggan(status);

CREATE TABLE IF NOT EXISTS tarif (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kode varchar(20) NOT NULL UNIQUE, nama varchar(100) NOT NULL,
 kategori_id uuid NOT NULL, nominal bigint NOT NULL, status tarif_status NOT NULL DEFAULT 'draft',
 berlaku_mulai timestamptz NOT NULL, berlaku_sampai timestamptz, approved_by uuid, approved_at timestamptz,
 catatan text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS tarif_kode_idx ON tarif(kode);
CREATE INDEX IF NOT EXISTS tarif_kategori_idx ON tarif(kategori_id);
CREATE INDEX IF NOT EXISTS tarif_status_idx ON tarif(status);
CREATE INDEX IF NOT EXISTS tarif_berlaku_idx ON tarif(berlaku_mulai, berlaku_sampai);

CREATE TABLE IF NOT EXISTS tagihan (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nomor_tagihan varchar(30) NOT NULL UNIQUE, pelanggan_id uuid NOT NULL,
 tarif_id uuid NOT NULL, periode varchar(7) NOT NULL, nominal bigint NOT NULL, dibayar bigint NOT NULL DEFAULT 0,
 status tagihan_status NOT NULL DEFAULT 'belum_bayar', jatuh_tempo timestamptz NOT NULL,
 diterbitkan_pada timestamptz NOT NULL DEFAULT now(), dibatalkan_pada timestamptz, dibatalkan_oleh uuid,
 alasan_pembatalan text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS tagihan_nomor_idx ON tagihan(nomor_tagihan);
CREATE INDEX IF NOT EXISTS tagihan_pelanggan_idx ON tagihan(pelanggan_id);
CREATE INDEX IF NOT EXISTS tagihan_tarif_idx ON tagihan(tarif_id);
CREATE INDEX IF NOT EXISTS tagihan_periode_idx ON tagihan(periode);
CREATE INDEX IF NOT EXISTS tagihan_status_idx ON tagihan(status);
CREATE UNIQUE INDEX IF NOT EXISTS tagihan_pelanggan_periode_idx ON tagihan(pelanggan_id, periode);

CREATE TABLE IF NOT EXISTS pembayaran (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nomor_pembayaran varchar(30) NOT NULL UNIQUE, tagihan_id uuid NOT NULL,
 pelanggan_id uuid NOT NULL, nominal bigint NOT NULL, metode pembayaran_metode NOT NULL DEFAULT 'tunai',
 referensi varchar(100), idempotency_key varchar(100) NOT NULL UNIQUE, dicatat_oleh uuid NOT NULL,
 dicatat_pada timestamptz NOT NULL DEFAULT now(), dibatalkan_pada timestamptz, dibatalkan_oleh uuid,
 alasan_pembatalan text, pembayaran_asli_id uuid, created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS pembayaran_nomor_idx ON pembayaran(nomor_pembayaran);
CREATE INDEX IF NOT EXISTS pembayaran_tagihan_idx ON pembayaran(tagihan_id);
CREATE INDEX IF NOT EXISTS pembayaran_pelanggan_idx ON pembayaran(pelanggan_id);
CREATE UNIQUE INDEX IF NOT EXISTS pembayaran_idempotency_idx ON pembayaran(idempotency_key);
CREATE INDEX IF NOT EXISTS pembayaran_dicatat_oleh_idx ON pembayaran(dicatat_oleh);
CREATE INDEX IF NOT EXISTS pembayaran_asli_idx ON pembayaran(pembayaran_asli_id);

CREATE TABLE IF NOT EXISTS tunggakan (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nomor_tunggakan varchar(30) NOT NULL UNIQUE, pelanggan_id uuid NOT NULL,
 tagihan_ids uuid[] NOT NULL, total_nominal bigint NOT NULL, status tunggakan_status NOT NULL DEFAULT 'terbuka',
 ditagih_oleh uuid, ditagih_pada timestamptz, lunas_pada timestamptz, catatan text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS tunggakan_nomor_idx ON tunggakan(nomor_tunggakan);
CREATE INDEX IF NOT EXISTS tunggakan_pelanggan_idx ON tunggakan(pelanggan_id);
CREATE INDEX IF NOT EXISTS tunggakan_status_idx ON tunggakan(status);

CREATE TABLE IF NOT EXISTS setoran (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nomor_setoran varchar(30) NOT NULL UNIQUE, petugas_id uuid NOT NULL,
 periode varchar(7) NOT NULL, total_nominal bigint NOT NULL, total_disetor bigint, alasan_selisih text,
 status setoran_status NOT NULL DEFAULT 'menunggu', disetor_pada timestamptz NOT NULL DEFAULT now(),
 diverifikasi_oleh uuid, diverifikasi_pada timestamptz, catatan text, created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT setoran_total_disetor_nonnegative CHECK (total_disetor IS NULL OR total_disetor >= 0),
 CONSTRAINT setoran_selisih_requires_reason CHECK (
  total_disetor IS NULL OR total_disetor = total_nominal OR length(trim(coalesce(alasan_selisih, ''))) > 0
 )
);
CREATE UNIQUE INDEX IF NOT EXISTS setoran_nomor_idx ON setoran(nomor_setoran);
CREATE INDEX IF NOT EXISTS setoran_petugas_idx ON setoran(petugas_id);
CREATE INDEX IF NOT EXISTS setoran_periode_idx ON setoran(periode);
CREATE INDEX IF NOT EXISTS setoran_status_idx ON setoran(status);

CREATE TABLE IF NOT EXISTS setoran_detail (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), setoran_id uuid NOT NULL, pembayaran_id uuid NOT NULL,
 nominal bigint NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS setoran_detail_setoran_idx ON setoran_detail(setoran_id);
CREATE UNIQUE INDEX IF NOT EXISTS setoran_detail_pembayaran_idx ON setoran_detail(pembayaran_id);

CREATE TABLE IF NOT EXISTS buku_kas (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), periode varchar(7) NOT NULL UNIQUE, saldo_awal bigint NOT NULL DEFAULT 0,
 total_pemasukan bigint NOT NULL DEFAULT 0, total_pengeluaran bigint NOT NULL DEFAULT 0, saldo_akhir bigint NOT NULL DEFAULT 0,
 status buku_kas_status NOT NULL DEFAULT 'draft', ditutup_oleh uuid, ditutup_pada timestamptz, dibuka_oleh uuid,
 dibuka_pada timestamptz, catatan text, created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS buku_kas_periode_idx ON buku_kas(periode);
CREATE INDEX IF NOT EXISTS buku_kas_status_idx ON buku_kas(status);

CREATE TABLE IF NOT EXISTS kas_transaksi (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), buku_kas_id uuid NOT NULL, jenis varchar(20) NOT NULL,
 nominal bigint NOT NULL, keterangan text NOT NULL, referensi_id uuid, referensi_tipe varchar(50),
 dicatat_oleh uuid NOT NULL, dicatat_pada timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS kas_transaksi_buku_kas_idx ON kas_transaksi(buku_kas_id);
CREATE INDEX IF NOT EXISTS kas_transaksi_referensi_idx ON kas_transaksi(referensi_id, referensi_tipe);

CREATE TABLE IF NOT EXISTS keluhan (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nomor_tiket varchar(30) NOT NULL UNIQUE, pelanggan_id uuid NOT NULL,
 judul varchar(255) NOT NULL, deskripsi text NOT NULL, status keluhan_status NOT NULL DEFAULT 'baru',
 ditangani_oleh uuid, ditangani_pada timestamptz, selesai_pada timestamptz, catatan_penanganan text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS keluhan_nomor_idx ON keluhan(nomor_tiket);
CREATE INDEX IF NOT EXISTS keluhan_pelanggan_idx ON keluhan(pelanggan_id);
CREATE INDEX IF NOT EXISTS keluhan_status_idx ON keluhan(status);

CREATE TABLE IF NOT EXISTS pengangkutan (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nomor_jadwal varchar(30) NOT NULL UNIQUE, tanggal timestamptz NOT NULL,
 rute varchar(255) NOT NULL, petugas_ids uuid[] NOT NULL, kendaraan varchar(100),
 status pengangkutan_status NOT NULL DEFAULT 'draft', catatan text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS pengangkutan_nomor_idx ON pengangkutan(nomor_jadwal);
CREATE INDEX IF NOT EXISTS pengangkutan_tanggal_idx ON pengangkutan(tanggal);
CREATE INDEX IF NOT EXISTS pengangkutan_status_idx ON pengangkutan(status);

CREATE TABLE IF NOT EXISTS penyuluhan (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nomor_kegiatan varchar(30) NOT NULL UNIQUE, judul varchar(255) NOT NULL,
 deskripsi text, tanggal timestamptz NOT NULL, lokasi varchar(255), narasumber varchar(255), peserta_ids uuid[],
 status penyuluhan_status NOT NULL DEFAULT 'draft', catatan text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS penyuluhan_nomor_idx ON penyuluhan(nomor_kegiatan);
CREATE INDEX IF NOT EXISTS penyuluhan_tanggal_idx ON penyuluhan(tanggal);
CREATE INDEX IF NOT EXISTS penyuluhan_status_idx ON penyuluhan(status);

CREATE TABLE IF NOT EXISTS pengumuman (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), judul varchar(255) NOT NULL, konten text NOT NULL,
 jenis pengumuman_jenis NOT NULL DEFAULT 'umum', prioritas integer NOT NULL DEFAULT 0, dilihat_oleh uuid[],
 is_published boolean NOT NULL DEFAULT false, published_at timestamptz, expired_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pengumuman_jenis_idx ON pengumuman(jenis);
CREATE INDEX IF NOT EXISTS pengumuman_published_idx ON pengumuman(is_published, published_at);

CREATE TABLE IF NOT EXISTS audit_log (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, action varchar(100) NOT NULL, entity varchar(50) NOT NULL,
 entity_id uuid, old_data text, new_data text, ip_address varchar(45), user_agent text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_log_user_idx ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS audit_log_entity_idx ON audit_log(entity, entity_id);
CREATE INDEX IF NOT EXISTS audit_log_action_idx ON audit_log(action);
CREATE INDEX IF NOT EXISTS audit_log_created_at_idx ON audit_log(created_at);

CREATE TABLE IF NOT EXISTS nomor_urut (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), prefix varchar(10) NOT NULL, periode varchar(7) NOT NULL,
 last_number integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS nomor_urut_prefix_periode_idx ON nomor_urut(prefix, periode);

CREATE TABLE IF NOT EXISTS outbox_notifikasi (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), channel varchar(20) NOT NULL, recipient varchar(255) NOT NULL,
 subject varchar(255), body text NOT NULL, status varchar(20) NOT NULL DEFAULT 'pending',
 attempts integer NOT NULL DEFAULT 0, last_error text, sent_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS outbox_notifikasi_status_idx ON outbox_notifikasi(status);
CREATE INDEX IF NOT EXISTS outbox_notifikasi_created_at_idx ON outbox_notifikasi(created_at);

CREATE TABLE IF NOT EXISTS settings (
 key varchar(100) PRIMARY KEY, value text NOT NULL, description text, updated_at timestamptz NOT NULL DEFAULT now()
);
