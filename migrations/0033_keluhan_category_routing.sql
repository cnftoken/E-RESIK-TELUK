-- Route resident complaints to the role responsible for each category.
ALTER TABLE public.keluhan
  ADD COLUMN IF NOT EXISTS kategori varchar(40) NOT NULL DEFAULT 'umum_administrasi';

DO $$
BEGIN
  ALTER TABLE public.keluhan
    ADD CONSTRAINT keluhan_kategori_check
    CHECK (kategori IN ('tagihan_pembayaran', 'pengangkutan_kebersihan', 'umum_administrasi'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS keluhan_kategori_status_idx
  ON public.keluhan(kategori, status);
