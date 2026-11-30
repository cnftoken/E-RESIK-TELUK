-- Preserve pre-ledger paid balances and enforce invoice balance against immutable allocation history.
CREATE TABLE public.tagihan_saldo_historis (
  tagihan_id uuid PRIMARY KEY REFERENCES public.tagihan(id) ON DELETE RESTRICT,
  saldo_dibayar bigint NOT NULL CONSTRAINT tagihan_saldo_historis_nonnegative CHECK (saldo_dibayar >= 0),
  captured_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.tagihan_saldo_historis (tagihan_id, saldo_dibayar)
SELECT id, dibayar FROM public.tagihan
ON CONFLICT (tagihan_id) DO NOTHING;

CREATE TABLE public.pembayaran_alokasi_reversal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pembayaran_alokasi_id uuid NOT NULL UNIQUE
    REFERENCES public.pembayaran_alokasi(id) ON DELETE RESTRICT,
  pembayaran_id uuid NOT NULL REFERENCES public.pembayaran(id) ON DELETE RESTRICT,
  tagihan_id uuid NOT NULL REFERENCES public.tagihan(id) ON DELETE RESTRICT,
  nominal bigint NOT NULL CONSTRAINT pembayaran_alokasi_reversal_nominal_positive CHECK (nominal > 0),
  alasan text NOT NULL,
  dibatalkan_oleh uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pembayaran_alokasi_reversal_reason_check CHECK (length(trim(alasan)) >= 5)
);

CREATE INDEX pembayaran_alokasi_reversal_tagihan_idx
  ON public.pembayaran_alokasi_reversal (tagihan_id);

CREATE OR REPLACE FUNCTION public.validate_payment_allocation_reversal()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  original_nominal bigint;
  original_payment_id uuid;
  original_tagihan_id uuid;
BEGIN
  SELECT nominal, pembayaran_id, tagihan_id
    INTO original_nominal, original_payment_id, original_tagihan_id
    FROM public.pembayaran_alokasi
   WHERE id = NEW.pembayaran_alokasi_id;

  IF NOT FOUND
     OR original_nominal <> NEW.nominal
     OR original_payment_id <> NEW.pembayaran_id
     OR original_tagihan_id <> NEW.tagihan_id THEN
    RAISE EXCEPTION 'allocation reversal must exactly match its original allocation'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER pembayaran_alokasi_reversal_validate
  BEFORE INSERT ON public.pembayaran_alokasi_reversal
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_payment_allocation_reversal();

CREATE OR REPLACE FUNCTION public.reject_financial_history_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'financial history is append-only'
    USING ERRCODE = 'P0001';
END;
$$;

CREATE TRIGGER pembayaran_alokasi_reversal_append_only
  BEFORE UPDATE OR DELETE ON public.pembayaran_alokasi_reversal
  FOR EACH ROW
  EXECUTE FUNCTION public.reject_financial_history_mutation();

CREATE TRIGGER tagihan_saldo_historis_append_only
  BEFORE UPDATE OR DELETE ON public.tagihan_saldo_historis
  FOR EACH ROW
  EXECUTE FUNCTION public.reject_financial_history_mutation();

CREATE TRIGGER tagihan_saldo_historis_no_insert
  BEFORE INSERT ON public.tagihan_saldo_historis
  FOR EACH ROW
  EXECUTE FUNCTION public.reject_financial_history_mutation();

CREATE OR REPLACE FUNCTION public.assert_payment_reversal_state()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  target_payment_id uuid;
  target_status status_pembayaran;
  allocation_count bigint;
  reversal_count bigint;
BEGIN
  IF TG_TABLE_NAME = 'pembayaran' THEN
    target_payment_id := NEW.id;
  ELSE
    target_payment_id := NEW.pembayaran_id;
  END IF;

  SELECT status INTO target_status
    FROM public.pembayaran
   WHERE id = target_payment_id;
  IF NOT FOUND THEN RETURN NULL; END IF;

  SELECT count(*) INTO allocation_count
    FROM public.pembayaran_alokasi
   WHERE pembayaran_id = target_payment_id;
  SELECT count(*) INTO reversal_count
    FROM public.pembayaran_alokasi_reversal
   WHERE pembayaran_id = target_payment_id;

  IF target_status = 'aktif' AND reversal_count > 0 THEN
    RAISE EXCEPTION 'active payment cannot have allocation reversals'
      USING ERRCODE = '23514';
  END IF;

  IF target_status = 'dibatalkan' THEN
    IF EXISTS (
      SELECT 1 FROM public.pembayaran_rekonsiliasi
       WHERE pembayaran_id = target_payment_id AND status = 'perlu_rekonsiliasi'
    ) OR EXISTS (
      SELECT 1 FROM public.setoran_pembayaran
       WHERE pembayaran_id = target_payment_id
    ) THEN
      RAISE EXCEPTION 'legacy or deposited payment cannot be cancelled directly'
        USING ERRCODE = '23514';
    END IF;

    IF allocation_count <> reversal_count THEN
      RAISE EXCEPTION 'cancelled payment must reverse every allocation'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER pembayaran_reversal_state_check
  AFTER UPDATE ON public.pembayaran
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION public.assert_payment_reversal_state();

CREATE CONSTRAINT TRIGGER pembayaran_alokasi_reversal_state_check
  AFTER INSERT ON public.pembayaran_alokasi_reversal
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION public.assert_payment_reversal_state();

CREATE OR REPLACE FUNCTION public.assert_invoice_payment_balance()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  target_invoice_id uuid;
  current_paid bigint;
  historical_paid bigint;
  allocated_total bigint;
  reversed_total bigint;
BEGIN
  IF TG_TABLE_NAME = 'tagihan' THEN
    target_invoice_id := NEW.id;
  ELSE
    target_invoice_id := NEW.tagihan_id;
  END IF;

  SELECT dibayar INTO current_paid
    FROM public.tagihan
   WHERE id = target_invoice_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT saldo_dibayar
    INTO historical_paid
    FROM public.tagihan_saldo_historis
   WHERE tagihan_id = target_invoice_id;
  historical_paid := COALESCE(historical_paid, 0);

  SELECT COALESCE(sum(nominal), 0)
    INTO allocated_total
    FROM public.pembayaran_alokasi
   WHERE tagihan_id = target_invoice_id;

  SELECT COALESCE(sum(nominal), 0)
    INTO reversed_total
    FROM public.pembayaran_alokasi_reversal
   WHERE tagihan_id = target_invoice_id;

  IF current_paid <> historical_paid + allocated_total - reversed_total THEN
    RAISE EXCEPTION 'invoice paid balance mismatch for tagihan %', target_invoice_id
      USING ERRCODE = '23514';
  END IF;

  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER tagihan_payment_balance_check
  AFTER INSERT OR UPDATE ON public.tagihan
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION public.assert_invoice_payment_balance();

CREATE CONSTRAINT TRIGGER pembayaran_alokasi_invoice_balance_check
  AFTER INSERT ON public.pembayaran_alokasi
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION public.assert_invoice_payment_balance();

CREATE CONSTRAINT TRIGGER pembayaran_alokasi_reversal_invoice_balance_check
  AFTER INSERT ON public.pembayaran_alokasi_reversal
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION public.assert_invoice_payment_balance();
