-- Enforce immutable receipts, append-only allocations, and exact payment distribution.
CREATE OR REPLACE FUNCTION public.reject_payment_financial_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF ROW(
    OLD.nomor_pembayaran,
    OLD.tagihan_id,
    OLD.pelanggan_id,
    OLD.nominal,
    OLD.metode,
    OLD.referensi,
    OLD.idempotency_key,
    OLD.dicatat_oleh,
    OLD.dicatat_pada,
    OLD.pembayaran_asli_id
  ) IS DISTINCT FROM ROW(
    NEW.nomor_pembayaran,
    NEW.tagihan_id,
    NEW.pelanggan_id,
    NEW.nominal,
    NEW.metode,
    NEW.referensi,
    NEW.idempotency_key,
    NEW.dicatat_oleh,
    NEW.dicatat_pada,
    NEW.pembayaran_asli_id
  ) THEN
    RAISE EXCEPTION 'payment financial fields are immutable; use reversal'
      USING ERRCODE = 'P0001';
  END IF;

  IF OLD.status = 'dibatalkan' AND ROW(
    NEW.status, NEW.dibatalkan_pada, NEW.dibatalkan_oleh, NEW.alasan_pembatalan
  ) IS DISTINCT FROM ROW(
    OLD.status, OLD.dibatalkan_pada, OLD.dibatalkan_oleh, OLD.alasan_pembatalan
  ) THEN
    RAISE EXCEPTION 'cancelled payment state is immutable'
      USING ERRCODE = 'P0001';
  END IF;

  IF OLD.status = 'aktif' AND NEW.status = 'dibatalkan'
     AND (NEW.dibatalkan_pada IS NULL
       OR NEW.dibatalkan_oleh IS NULL
       OR length(trim(coalesce(NEW.alasan_pembatalan, ''))) < 5) THEN
    RAISE EXCEPTION 'payment cancellation requires actor, timestamp, and reason'
      USING ERRCODE = '23514';
  END IF;

  IF OLD.status = 'aktif' AND NEW.status = 'aktif'
     AND (NEW.dibatalkan_pada IS NOT NULL OR NEW.dibatalkan_oleh IS NOT NULL
       OR NEW.alasan_pembatalan IS NOT NULL) THEN
    RAISE EXCEPTION 'active payment cannot contain cancellation metadata'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER pembayaran_financial_immutable
  BEFORE UPDATE ON public.pembayaran
  FOR EACH ROW
  EXECUTE FUNCTION public.reject_payment_financial_mutation();

CREATE OR REPLACE FUNCTION public.reject_pembayaran_alokasi_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'pembayaran_alokasi is append-only; use payment reversal'
    USING ERRCODE = 'P0001';
END;
$$;

CREATE TRIGGER pembayaran_alokasi_append_only
  BEFORE UPDATE OR DELETE ON public.pembayaran_alokasi
  FOR EACH ROW
  EXECUTE FUNCTION public.reject_pembayaran_alokasi_mutation();

CREATE OR REPLACE FUNCTION public.assert_payment_distribution()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  target_payment_id uuid;
  target_status status_pembayaran;
  target_nominal bigint;
  allocated_total bigint;
  credit_total bigint;
BEGIN
  IF TG_TABLE_NAME = 'pembayaran' THEN
    target_payment_id := NEW.id;
  ELSE
    target_payment_id := NEW.pembayaran_id;
  END IF;

  SELECT status, nominal
    INTO target_status, target_nominal
    FROM public.pembayaran
   WHERE id = target_payment_id;

  IF NOT FOUND OR target_status <> 'aktif' THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(sum(nominal), 0)
    INTO allocated_total
    FROM public.pembayaran_alokasi
   WHERE pembayaran_id = target_payment_id;

  SELECT COALESCE(sum(mutasi), 0)
    INTO credit_total
    FROM public.kredit_ledger
   WHERE pembayaran_id = target_payment_id;

  IF allocated_total + credit_total <> target_nominal THEN
    RAISE EXCEPTION 'payment distribution mismatch for payment %', target_payment_id
      USING ERRCODE = '23514';
  END IF;

  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER pembayaran_distribution_check
  AFTER INSERT OR UPDATE ON public.pembayaran
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION public.assert_payment_distribution();

CREATE CONSTRAINT TRIGGER pembayaran_alokasi_distribution_check
  AFTER INSERT ON public.pembayaran_alokasi
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION public.assert_payment_distribution();

CREATE CONSTRAINT TRIGGER kredit_ledger_distribution_check
  AFTER INSERT ON public.kredit_ledger
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION public.assert_payment_distribution();
