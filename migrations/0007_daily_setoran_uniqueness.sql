-- One active, unsubmitted daily cash deposit per officer (WIB date).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.setoran
    WHERE status = 'menunggu' AND total_disetor IS NULL
    GROUP BY petugas_id, (disetor_pada AT TIME ZONE 'Asia/Jakarta')::date
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate active daily setoran exists; reconcile before applying 0007.';
  END IF;
END
$$;

CREATE UNIQUE INDEX setoran_one_active_per_officer_day_idx
  ON public.setoran (
    petugas_id,
    ((disetor_pada AT TIME ZONE 'Asia/Jakarta')::date)
  )
  WHERE status = 'menunggu' AND total_disetor IS NULL;
