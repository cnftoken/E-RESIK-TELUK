-- Extend payment methods and add the explicit payment lifecycle required by PRD 7.3.
ALTER TYPE public.pembayaran_metode ADD VALUE IF NOT EXISTS 'ewallet';
ALTER TYPE public.pembayaran_metode ADD VALUE IF NOT EXISTS 'lainnya';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'status_pembayaran') THEN
    CREATE TYPE public.status_pembayaran AS ENUM ('aktif', 'dibatalkan');
  END IF;
END
$$;

ALTER TABLE public.pembayaran
  ADD COLUMN IF NOT EXISTS status status_pembayaran NOT NULL DEFAULT 'aktif';

UPDATE public.pembayaran
SET status = 'dibatalkan'
WHERE dibatalkan_pada IS NOT NULL
  AND status <> 'dibatalkan';

CREATE INDEX IF NOT EXISTS pembayaran_status_tanggal_idx
  ON public.pembayaran (status, dicatat_pada);
