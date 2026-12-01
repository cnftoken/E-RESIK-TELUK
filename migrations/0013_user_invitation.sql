-- FR-USER-01: User invitation with cryptographic token, one-time use, expiry.
CREATE TABLE IF NOT EXISTS public.user_invitation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(255) NOT NULL,
  role user_role NOT NULL,
  wilayah_id uuid REFERENCES public.wilayah(id) ON DELETE SET NULL,
  token_hash varchar(255) NOT NULL UNIQUE,
  invited_by uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS user_invitation_email_idx ON public.user_invitation (email);
CREATE INDEX IF NOT EXISTS user_invitation_token_hash_idx ON public.user_invitation (token_hash);
CREATE INDEX IF NOT EXISTS user_invitation_expires_idx ON public.user_invitation (expires_at);
CREATE INDEX IF NOT EXISTS user_invitation_accepted_idx ON public.user_invitation (accepted_at);