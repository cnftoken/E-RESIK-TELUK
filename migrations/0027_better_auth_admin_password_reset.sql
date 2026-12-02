ALTER TABLE public.users
  ADD COLUMN banned boolean NOT NULL DEFAULT false,
  ADD COLUMN ban_reason text,
  ADD COLUMN ban_expires timestamptz;

ALTER TABLE public.sessions
  ADD COLUMN impersonated_by uuid;
