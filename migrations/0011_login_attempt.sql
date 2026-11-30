-- Stage 2: login attempt tracking for FR-AUT-06 (lockout) and FR-AUT-05 (inactive).
CREATE TABLE IF NOT EXISTS public.login_attempt (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(255) NOT NULL UNIQUE,
  gagal integer NOT NULL DEFAULT 0,
  jendela_mulai timestamptz NOT NULL DEFAULT now(),
  terkunci_sampai timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_attempt_email_idx ON public.login_attempt(email);