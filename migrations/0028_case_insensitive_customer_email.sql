CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx
  ON public.users (lower(btrim(email)));

CREATE UNIQUE INDEX IF NOT EXISTS pelanggan_email_lower_idx
  ON public.pelanggan (lower(btrim(email)))
  WHERE email IS NOT NULL AND length(btrim(email)) > 0;
