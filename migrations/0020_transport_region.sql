ALTER TABLE public.pengangkutan
  ADD COLUMN target_wilayah_id uuid REFERENCES public.wilayah(id) ON DELETE RESTRICT;

CREATE INDEX pengangkutan_target_wilayah_idx
  ON public.pengangkutan(target_wilayah_id, tanggal);
