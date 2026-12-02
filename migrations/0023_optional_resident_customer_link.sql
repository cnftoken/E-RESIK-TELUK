ALTER TABLE public.user_registration_request
  ALTER COLUMN pelanggan_id DROP NOT NULL;

DROP INDEX IF EXISTS public.user_registration_request_pending_customer_idx;

CREATE UNIQUE INDEX user_registration_request_pending_customer_idx
  ON public.user_registration_request(pelanggan_id)
  WHERE status = 'pending' AND pelanggan_id IS NOT NULL;
