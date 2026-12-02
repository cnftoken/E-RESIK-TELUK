CREATE TYPE public.pengangkutan_realisasi_status AS ENUM ('selesai', 'sebagian', 'batal');
CREATE TYPE public.kendala_operasional_status AS ENUM ('buka', 'ditangani', 'selesai');
CREATE TYPE public.penyuluhan_jenis AS ENUM (
  'sosialisasi',
  'edukasi',
  'kerja_bakti',
  'pemeriksaan_kesehatan_lingkungan'
);

ALTER TYPE public.penyuluhan_status ADD VALUE 'berlangsung';

CREATE TABLE public.rute (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kode varchar(30) NOT NULL UNIQUE,
  nama varchar(255) NOT NULL,
  deskripsi text,
  wilayah_id uuid REFERENCES public.wilayah(id) ON DELETE RESTRICT,
  aktif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rute_wilayah_idx ON public.rute(wilayah_id);
CREATE INDEX rute_aktif_idx ON public.rute(aktif);

CREATE TABLE public.kendaraan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nomor_polisi varchar(20) NOT NULL UNIQUE,
  jenis varchar(100) NOT NULL,
  kapasitas integer CHECK (kapasitas IS NULL OR kapasitas > 0),
  aktif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX kendaraan_aktif_idx ON public.kendaraan(aktif);

CREATE TABLE public.petugas_lapangan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama varchar(255) NOT NULL,
  kontak varchar(50),
  wilayah_id uuid REFERENCES public.wilayah(id) ON DELETE SET NULL,
  aktif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX petugas_lapangan_wilayah_idx ON public.petugas_lapangan(wilayah_id);
CREATE INDEX petugas_lapangan_aktif_idx ON public.petugas_lapangan(aktif);

ALTER TABLE public.pengangkutan
  ADD COLUMN rute_id uuid REFERENCES public.rute(id) ON DELETE RESTRICT,
  ADD COLUMN kendaraan_id uuid REFERENCES public.kendaraan(id) ON DELETE RESTRICT,
  ADD COLUMN petugas_lapangan_ids uuid[] NOT NULL DEFAULT ARRAY[]::uuid[],
  ADD COLUMN frekuensi varchar(80),
  ADD COLUMN realisasi_status public.pengangkutan_realisasi_status,
  ADD COLUMN alasan_batal text,
  ADD COLUMN dokumentasi jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(dokumentasi) = 'array');

CREATE UNIQUE INDEX pengangkutan_kendaraan_jadwal_unique
  ON public.pengangkutan(
    kendaraan_id,
    date_trunc('hour', tanggal AT TIME ZONE 'Asia/Jakarta')
  )
  WHERE kendaraan_id IS NOT NULL AND status <> 'dibatalkan';

CREATE TABLE public.kendala_operasional (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pengangkutan_id uuid REFERENCES public.pengangkutan(id) ON DELETE SET NULL,
  wilayah_id uuid NOT NULL REFERENCES public.wilayah(id) ON DELETE RESTRICT,
  judul varchar(255) NOT NULL,
  deskripsi text NOT NULL,
  status public.kendala_operasional_status NOT NULL DEFAULT 'buka',
  ditangani_oleh uuid REFERENCES public.users(id) ON DELETE SET NULL,
  dibuat_oleh uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX kendala_operasional_status_wilayah_idx
  ON public.kendala_operasional(status, wilayah_id);
CREATE INDEX kendala_operasional_pengangkutan_idx
  ON public.kendala_operasional(pengangkutan_id);

ALTER TABLE public.penyuluhan
  ADD COLUMN jenis public.penyuluhan_jenis NOT NULL DEFAULT 'edukasi',
  ADD COLUMN penanggung_jawab_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN is_public boolean NOT NULL DEFAULT false,
  ADD COLUMN dokumentasi jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(dokumentasi) = 'array');

CREATE TABLE public.kegiatan_peserta (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kegiatan_id uuid NOT NULL REFERENCES public.penyuluhan(id) ON DELETE CASCADE,
  pelanggan_id uuid REFERENCES public.pelanggan(id) ON DELETE SET NULL,
  nama varchar(255) NOT NULL,
  kontak varchar(50),
  hadir boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX kegiatan_peserta_kegiatan_idx ON public.kegiatan_peserta(kegiatan_id);
CREATE INDEX kegiatan_peserta_pelanggan_idx ON public.kegiatan_peserta(pelanggan_id);
CREATE UNIQUE INDEX kegiatan_peserta_unique_customer_idx
  ON public.kegiatan_peserta(kegiatan_id, pelanggan_id)
  WHERE pelanggan_id IS NOT NULL;
