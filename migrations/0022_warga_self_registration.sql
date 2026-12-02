CREATE TYPE public.pendaftaran_warga_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE public.user_registration_request (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  pelanggan_id uuid NOT NULL REFERENCES public.pelanggan(id) ON DELETE RESTRICT,
  status public.pendaftaran_warga_status NOT NULL DEFAULT 'pending',
  reviewed_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  CONSTRAINT user_registration_review_fields_check
    CHECK ((status = 'pending' AND user_id IS NOT NULL AND reviewed_by IS NULL AND reviewed_at IS NULL) OR
           (status = 'approved' AND user_id IS NOT NULL AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL) OR
           (status = 'rejected' AND user_id IS NULL AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))
);

CREATE INDEX user_registration_request_user_idx ON public.user_registration_request(user_id);
CREATE INDEX user_registration_request_status_idx ON public.user_registration_request(status);
CREATE UNIQUE INDEX user_registration_request_pending_customer_idx
  ON public.user_registration_request(pelanggan_id)
  WHERE status = 'pending';
CREATE UNIQUE INDEX user_registration_request_pending_user_idx
  ON public.user_registration_request(user_id)
  WHERE status = 'pending' AND user_id IS NOT NULL;

CREATE TABLE public.registration_attempt (
  customer_key_hash varchar(64) PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 0
    CONSTRAINT registration_attempt_count_check CHECK (attempts >= 0),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX registration_attempt_window_started_idx
  ON public.registration_attempt(window_started_at);
