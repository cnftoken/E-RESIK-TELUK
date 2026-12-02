ALTER TABLE public.pelanggan
  ADD COLUMN nik_hash varchar(64),
  ADD COLUMN no_telp_hash varchar(64);

CREATE UNIQUE INDEX pelanggan_nik_hash_idx
  ON public.pelanggan (nik_hash)
  WHERE nik_hash IS NOT NULL;

CREATE UNIQUE INDEX pelanggan_no_telp_hash_idx
  ON public.pelanggan (no_telp_hash)
  WHERE no_telp_hash IS NOT NULL;
