-- Stage 1: align the data foundation with PRD Bagian 7.
-- 1. Replace the four legacy roles with the eight PRD roles (Bagian 4.1).
-- 2. Replace the legacy setoran status set with the PRD set (Bagian 7.3).
-- 3. Rename the misspelled enum value 'dibatalakan' to 'dibatalkan' (RENAME VALUE).
-- 4. Add tarif.diusulkan_oleh and tarif.dasar_hukum (FR-TRF-01, FR-TRF-05).
-- 5. Add the PRD tables periode_kunci, job_run, and permintaan_persetujuan.
-- 6. Add foreign keys that were missing on core relations (Bagian 7.4).

-- 1. Eight PRD roles. Recreate the enum because values are added and removed.
CREATE TYPE public.user_role_v2 AS ENUM (
  'pelindung',
  'ketua',
  'sekretaris',
  'bendahara',
  'seksi_iuran',
  'seksi_operasional',
  'seksi_penyuluhan',
  'warga'
);

ALTER TABLE public.users ALTER COLUMN role DROP DEFAULT;
ALTER TABLE public.users
  ALTER COLUMN role TYPE public.user_role_v2
  USING (
    CASE role::text
      WHEN 'super_admin' THEN 'ketua'::public.user_role_v2
      WHEN 'admin' THEN 'sekretaris'::public.user_role_v2
      WHEN 'petugas' THEN 'seksi_iuran'::public.user_role_v2
      WHEN 'warga' THEN 'warga'::public.user_role_v2
      ELSE 'warga'::public.user_role_v2
    END
  );
DROP TYPE public.user_role;
ALTER TYPE public.user_role_v2 RENAME TO user_role;
ALTER TABLE public.users ALTER COLUMN role SET DEFAULT 'warga';

-- 2. PRD setoran status set (Bagian 7.3): diajukan, diverifikasi, selisih.
DROP INDEX IF EXISTS public.setoran_one_active_per_officer_day_idx;
CREATE TYPE public.setoran_status_v2 AS ENUM ('diajukan', 'diverifikasi', 'selisih');

ALTER TABLE public.setoran ALTER COLUMN status DROP DEFAULT;
ALTER TABLE public.setoran
  ALTER COLUMN status TYPE public.setoran_status_v2
  USING (
    CASE status::text
      WHEN 'menunggu' THEN 'diajukan'::public.setoran_status_v2
      WHEN 'diterima' THEN 'diverifikasi'::public.setoran_status_v2
      WHEN 'ditolak' THEN 'diajukan'::public.setoran_status_v2
      WHEN 'selisih' THEN 'selisih'::public.setoran_status_v2
      ELSE 'diajukan'::public.setoran_status_v2
    END
  );
DROP TYPE public.setoran_status;
ALTER TYPE public.setoran_status_v2 RENAME TO setoran_status;
ALTER TABLE public.setoran ALTER COLUMN status SET DEFAULT 'diajukan';

CREATE UNIQUE INDEX IF NOT EXISTS setoran_one_active_per_officer_day_idx
  ON public.setoran (petugas_id, ((disetor_pada AT TIME ZONE 'Asia/Jakarta')::date))
  WHERE status = 'diajukan' AND total_disetor IS NULL;

-- 3. Fix the misspelled 'dibatalakan' enum value in place (RENAME VALUE, no type swap).
ALTER TYPE public.tunggakan_status RENAME VALUE 'dibatalakan' TO 'dibatalkan';
ALTER TYPE public.pengangkutan_status RENAME VALUE 'dibatalakan' TO 'dibatalkan';
ALTER TYPE public.penyuluhan_status RENAME VALUE 'dibatalakan' TO 'dibatalkan';

-- 3b. PRD pelanggan status set (Bagian 7.3): aktif, nonaktif, pindah.
CREATE TYPE public.pelanggan_status_v2 AS ENUM ('aktif', 'nonaktif', 'pindah');
ALTER TABLE public.pelanggan ALTER COLUMN status DROP DEFAULT;
ALTER TABLE public.pelanggan
  ALTER COLUMN status TYPE public.pelanggan_status_v2
  USING (
    CASE status::text
      WHEN 'aktif' THEN 'aktif'::public.pelanggan_status_v2
      WHEN 'nonaktif' THEN 'nonaktif'::public.pelanggan_status_v2
      ELSE 'aktif'::public.pelanggan_status_v2
    END
  );
DROP TYPE public.pelanggan_status;
ALTER TYPE public.pelanggan_status_v2 RENAME TO pelanggan_status;
ALTER TABLE public.pelanggan ALTER COLUMN status SET DEFAULT 'aktif';

-- 4. Tarif: proposer and legal basis (FR-TRF-01, FR-TRF-05).
ALTER TABLE public.tarif
  ADD COLUMN IF NOT EXISTS diusulkan_oleh uuid REFERENCES public.users(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS dasar_hukum text;

-- 5. New PRD tables.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'permintaan_persetujuan_status') THEN
    CREATE TYPE public.permintaan_persetujuan_status AS ENUM ('menunggu', 'disetujui', 'ditolak');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'job_run_status') THEN
    CREATE TYPE public.job_run_status AS ENUM ('berjalan', 'selesai', 'gagal');
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.periode_kunci (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  periode varchar(7) NOT NULL UNIQUE,
  ditutup_oleh uuid REFERENCES public.users(id) ON DELETE RESTRICT,
  ditutup_pada timestamptz,
  dibuka_oleh uuid REFERENCES public.users(id) ON DELETE RESTRICT,
  dibuka_pada timestamptz,
  alasan_pembukaan text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS periode_kunci_periode_idx ON public.periode_kunci(periode);

CREATE TABLE IF NOT EXISTS public.job_run (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama varchar(100) NOT NULL,
  periode varchar(7),
  mulai timestamptz NOT NULL DEFAULT now(),
  selesai timestamptz,
  status public.job_run_status NOT NULL DEFAULT 'berjalan',
  jumlah_diproses integer NOT NULL DEFAULT 0,
  catatan text
);
CREATE INDEX IF NOT EXISTS job_run_nama_idx ON public.job_run(nama, mulai);
CREATE INDEX IF NOT EXISTS job_run_status_idx ON public.job_run(status);

CREATE TABLE IF NOT EXISTS public.permintaan_persetujuan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jenis varchar(50) NOT NULL,
  payload text NOT NULL,
  diajukan_oleh uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  status public.permintaan_persetujuan_status NOT NULL DEFAULT 'menunggu',
  diputuskan_oleh uuid REFERENCES public.users(id) ON DELETE RESTRICT,
  diputuskan_pada timestamptz,
  alasan text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS permintaan_persetujuan_status_idx ON public.permintaan_persetujuan(status);
CREATE INDEX IF NOT EXISTS permintaan_persetujuan_jenis_idx ON public.permintaan_persetujuan(jenis);
CREATE INDEX IF NOT EXISTS permintaan_persetujuan_diajukan_idx ON public.permintaan_persetujuan(diajukan_oleh);

-- 6. Foreign keys that were missing on core relations (Bagian 7.4).
ALTER TABLE public.pelanggan
  DROP CONSTRAINT IF EXISTS pelanggan_wilayah_fk,
  DROP CONSTRAINT IF EXISTS pelanggan_kategori_fk;
ALTER TABLE public.pelanggan
  ADD CONSTRAINT pelanggan_wilayah_fk FOREIGN KEY (wilayah_id) REFERENCES public.wilayah(id) ON DELETE RESTRICT,
  ADD CONSTRAINT pelanggan_kategori_fk FOREIGN KEY (kategori_id) REFERENCES public.kategori(id) ON DELETE RESTRICT;

ALTER TABLE public.tagihan
  DROP CONSTRAINT IF EXISTS tagihan_pelanggan_fk,
  DROP CONSTRAINT IF EXISTS tagihan_tarif_fk;
ALTER TABLE public.tagihan
  ADD CONSTRAINT tagihan_pelanggan_fk FOREIGN KEY (pelanggan_id) REFERENCES public.pelanggan(id) ON DELETE RESTRICT,
  ADD CONSTRAINT tagihan_tarif_fk FOREIGN KEY (tarif_id) REFERENCES public.tarif(id) ON DELETE RESTRICT;

ALTER TABLE public.pembayaran
  DROP CONSTRAINT IF EXISTS pembayaran_pelanggan_fk;
ALTER TABLE public.pembayaran
  ADD CONSTRAINT pembayaran_pelanggan_fk FOREIGN KEY (pelanggan_id) REFERENCES public.pelanggan(id) ON DELETE RESTRICT;

ALTER TABLE public.setoran
  DROP CONSTRAINT IF EXISTS setoran_petugas_fk;
ALTER TABLE public.setoran
  ADD CONSTRAINT setoran_petugas_fk FOREIGN KEY (petugas_id) REFERENCES public.users(id) ON DELETE RESTRICT;

ALTER TABLE public.kas_transaksi
  DROP CONSTRAINT IF EXISTS kas_transaksi_buku_kas_fk;
ALTER TABLE public.kas_transaksi
  ADD CONSTRAINT kas_transaksi_buku_kas_fk FOREIGN KEY (buku_kas_id) REFERENCES public.buku_kas(id) ON DELETE RESTRICT;

ALTER TABLE public.keluhan
  DROP CONSTRAINT IF EXISTS keluhan_pelanggan_fk;
ALTER TABLE public.keluhan
  ADD CONSTRAINT keluhan_pelanggan_fk FOREIGN KEY (pelanggan_id) REFERENCES public.pelanggan(id) ON DELETE RESTRICT;

ALTER TABLE public.tunggakan
  DROP CONSTRAINT IF EXISTS tunggakan_pelanggan_fk;
ALTER TABLE public.tunggakan
  ADD CONSTRAINT tunggakan_pelanggan_fk FOREIGN KEY (pelanggan_id) REFERENCES public.pelanggan(id) ON DELETE RESTRICT;

-- Give the inline positive-value checks stable, PRD-aligned names.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pembayaran_alokasi_nominal_check' AND conrelid = 'public.pembayaran_alokasi'::regclass) THEN
    ALTER TABLE public.pembayaran_alokasi RENAME CONSTRAINT pembayaran_alokasi_nominal_check TO pembayaran_alokasi_nominal_positive;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'setoran_pembayaran_nominal_check' AND conrelid = 'public.setoran_pembayaran'::regclass) THEN
    ALTER TABLE public.setoran_pembayaran RENAME CONSTRAINT setoran_pembayaran_nominal_check TO setoran_pembayaran_nominal_positive;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'kredit_ledger_mutasi_check' AND conrelid = 'public.kredit_ledger'::regclass) THEN
    ALTER TABLE public.kredit_ledger RENAME CONSTRAINT kredit_ledger_mutasi_check TO kredit_ledger_mutasi_nonzero;
  END IF;
END
$$;