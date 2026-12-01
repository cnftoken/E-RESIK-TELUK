ALTER TABLE public.tagihan
  ADD COLUMN IF NOT EXISTS pengaturan_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb;

UPDATE public.tagihan
SET pengaturan_snapshot =
  COALESCE(
    (SELECT value::jsonb FROM public.settings WHERE key = 'umum' LIMIT 1),
    '{}'::jsonb
  ) || jsonb_build_object(
    'kopSurat',
    COALESCE(
      (SELECT value FROM public.settings WHERE key = 'kop_surat' LIMIT 1),
      'PEMERINTAH KELURAHAN TELUK'
    )
  )
WHERE pengaturan_snapshot = '{}'::jsonb;
