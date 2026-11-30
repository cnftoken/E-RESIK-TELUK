-- PRD 7.5 financial constraints, lookup indexes, and append-only audit protection.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'tagihan_dibayar_bounds'
      AND conrelid = 'public.tagihan'::regclass
  ) THEN
    ALTER TABLE public.tagihan
      ADD CONSTRAINT tagihan_dibayar_bounds
      CHECK (dibayar >= 0 AND dibayar <= nominal);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'pembayaran_nominal_positive'
      AND conrelid = 'public.pembayaran'::regclass
  ) THEN
    ALTER TABLE public.pembayaran
      ADD CONSTRAINT pembayaran_nominal_positive
      CHECK (nominal > 0);
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS setoran_detail_pembayaran_idx
  ON public.setoran_detail (pembayaran_id);

CREATE INDEX IF NOT EXISTS pelanggan_wilayah_status_idx
  ON public.pelanggan (wilayah_id, status);

CREATE INDEX IF NOT EXISTS pelanggan_nama_trgm_idx
  ON public.pelanggan USING GIN (nama gin_trgm_ops);

CREATE INDEX IF NOT EXISTS tagihan_periode_status_idx
  ON public.tagihan (periode, status);

CREATE INDEX IF NOT EXISTS pembayaran_dicatat_pada_idx
  ON public.pembayaran (dicatat_pada);

CREATE INDEX IF NOT EXISTS audit_log_entity_idx
  ON public.audit_log (entity, entity_id);

CREATE OR REPLACE FUNCTION public.reject_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only'
    USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS audit_log_append_only ON public.audit_log;

CREATE TRIGGER audit_log_append_only
  BEFORE UPDATE OR DELETE ON public.audit_log
  FOR EACH ROW
  EXECUTE FUNCTION public.reject_audit_log_mutation();
