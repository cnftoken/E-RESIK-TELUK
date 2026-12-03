-- Replace legacy phone-derived customer numbers with permanent system identifiers.
-- Ranking and sequence seeding happen in one migration transaction so the next
-- registration continues after the highest identifier for each registration year.
WITH ranked AS (
  SELECT
    id,
    to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY') AS tahun,
    row_number() OVER (
      PARTITION BY to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY')
      ORDER BY created_at, id
    ) AS urutan
  FROM public.pelanggan
),
updated AS (
  UPDATE public.pelanggan AS p
  SET nomor_pelanggan =
    'PLG-' || ranked.tahun || '-' ||
    CASE
      WHEN ranked.urutan < 1000000 THEN lpad(ranked.urutan::text, 6, '0')
      ELSE ranked.urutan::text
    END
  FROM ranked
  WHERE p.id = ranked.id
  RETURNING
    substring(p.nomor_pelanggan FROM 5 FOR 4) AS tahun,
    substring(p.nomor_pelanggan FROM 10)::integer AS urutan
)
INSERT INTO public.nomor_urut (prefix, periode, last_number, updated_at)
SELECT 'PLG', tahun, max(urutan), now()
FROM updated
GROUP BY tahun
ON CONFLICT (prefix, periode)
DO UPDATE SET
  last_number = GREATEST(public.nomor_urut.last_number, EXCLUDED.last_number),
  updated_at = now();
