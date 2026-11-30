-- Align invoice lifecycle enum with PRD 7.3 and 9.1.
CREATE TYPE public.tagihan_status_v2 AS ENUM (
  'draft',
  'terbit',
  'sebagian',
  'lunas',
  'dibatalkan'
);

ALTER TABLE public.tagihan
  ALTER COLUMN status DROP DEFAULT;

ALTER TABLE public.tagihan
  ALTER COLUMN status TYPE public.tagihan_status_v2
  USING (
    CASE status::text
      WHEN 'belum_bayar' THEN 'terbit'::public.tagihan_status_v2
      ELSE status::text::public.tagihan_status_v2
    END
  );

DROP TYPE public.tagihan_status;
ALTER TYPE public.tagihan_status_v2 RENAME TO tagihan_status;

ALTER TABLE public.tagihan
  ALTER COLUMN status SET DEFAULT 'terbit';
