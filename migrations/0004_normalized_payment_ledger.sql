-- Normalized payment allocations, customer credit ledger, and cash-deposit links.
-- The legacy single-invoice pointer becomes optional; new payments may be credit-only.
ALTER TABLE public.pembayaran ALTER COLUMN tagihan_id DROP NOT NULL;

-- Existing payment rows are not backfilled into allocations: the legacy application
-- did not persist the split across invoices, so reconstructing it would invent data.
CREATE TABLE public.pembayaran_alokasi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pembayaran_id uuid NOT NULL REFERENCES public.pembayaran(id) ON DELETE RESTRICT,
  tagihan_id uuid NOT NULL REFERENCES public.tagihan(id) ON DELETE RESTRICT,
  nominal bigint NOT NULL CHECK (nominal > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pembayaran_alokasi_payment_invoice_unique UNIQUE (pembayaran_id, tagihan_id)
);

CREATE INDEX pembayaran_alokasi_tagihan_idx
  ON public.pembayaran_alokasi (tagihan_id);

CREATE TABLE public.kredit_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pelanggan_id uuid NOT NULL REFERENCES public.pelanggan(id) ON DELETE RESTRICT,
  pembayaran_id uuid REFERENCES public.pembayaran(id) ON DELETE RESTRICT,
  tipe varchar(32) NOT NULL,
  mutasi bigint NOT NULL CHECK (mutasi <> 0),
  idempotency_key varchar(120) NOT NULL UNIQUE,
  catatan text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT kredit_ledger_tipe_check
    CHECK (tipe IN ('penerimaan', 'pemakaian', 'pembatalan_penerimaan', 'penyesuaian'))
);

CREATE INDEX kredit_ledger_pelanggan_created_idx
  ON public.kredit_ledger (pelanggan_id, created_at, id);

CREATE INDEX kredit_ledger_pembayaran_idx
  ON public.kredit_ledger (pembayaran_id);

CREATE TABLE public.setoran_pembayaran (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setoran_id uuid NOT NULL REFERENCES public.setoran(id) ON DELETE RESTRICT,
  pembayaran_id uuid NOT NULL UNIQUE REFERENCES public.pembayaran(id) ON DELETE RESTRICT,
  nominal bigint NOT NULL CHECK (nominal > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX setoran_pembayaran_setoran_idx
  ON public.setoran_pembayaran (setoran_id);

-- Preserve the already recorded setoran-to-payment relationship.
INSERT INTO public.setoran_pembayaran (setoran_id, pembayaran_id, nominal, created_at)
SELECT setoran_id, pembayaran_id, nominal, created_at
FROM public.setoran_detail
ON CONFLICT (pembayaran_id) DO NOTHING;

CREATE TABLE public.pembayaran_rekonsiliasi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pembayaran_id uuid NOT NULL UNIQUE REFERENCES public.pembayaran(id) ON DELETE RESTRICT,
  status varchar(20) NOT NULL DEFAULT 'perlu_rekonsiliasi'
    CHECK (status IN ('perlu_rekonsiliasi', 'selesai')),
  alasan text NOT NULL,
  direkonsiliasi_oleh uuid,
  direkonsiliasi_pada timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pembayaran_rekonsiliasi_completion_check CHECK (
    (status = 'perlu_rekonsiliasi' AND direkonsiliasi_oleh IS NULL AND direkonsiliasi_pada IS NULL)
    OR
    (status = 'selesai' AND direkonsiliasi_oleh IS NOT NULL AND direkonsiliasi_pada IS NOT NULL)
  )
);

-- Legacy rows cannot be accurately split into invoices/credit from aggregate balances.
-- Keep them visible and block unsafe reversals until an operator reconciles source records.
INSERT INTO public.pembayaran_rekonsiliasi (pembayaran_id, alasan)
SELECT id, 'Alokasi historis tidak tersimpan pada versi aplikasi sebelumnya; perlu rekonsiliasi manual.'
FROM public.pembayaran
ON CONFLICT (pembayaran_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.reject_kredit_ledger_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'kredit_ledger is append-only'
    USING ERRCODE = 'P0001';
END;
$$;

CREATE TRIGGER kredit_ledger_append_only
  BEFORE UPDATE OR DELETE ON public.kredit_ledger
  FOR EACH ROW
  EXECUTE FUNCTION public.reject_kredit_ledger_mutation();

CREATE INDEX pembayaran_rekonsiliasi_status_idx
  ON public.pembayaran_rekonsiliasi (status);
