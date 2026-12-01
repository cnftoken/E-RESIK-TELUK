-- FR-PGM-01/02: target wilayah/kategori dan arsip pengumuman.
ALTER TABLE public.pengumuman
  ADD COLUMN IF NOT EXISTS target_wilayah_id uuid,
  ADD COLUMN IF NOT EXISTS target_kategori_id uuid,
  ADD COLUMN IF NOT EXISTS archived boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS pengumuman_archived_idx ON public.pengumuman (archived);