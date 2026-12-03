-- Bind each operational vehicle to the region it serves.
-- Existing records remain unassigned until a Ketua assigns them in the operational UI.
ALTER TABLE public.kendaraan
  ADD COLUMN IF NOT EXISTS wilayah_id uuid;

DO $$
BEGIN
  ALTER TABLE public.kendaraan
    ADD CONSTRAINT kendaraan_wilayah_id_fkey
    FOREIGN KEY (wilayah_id) REFERENCES public.wilayah(id) ON DELETE RESTRICT;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS kendaraan_wilayah_idx
  ON public.kendaraan(wilayah_id);
