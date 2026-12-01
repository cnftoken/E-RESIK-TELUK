ALTER TABLE public.pelanggan
  ADD COLUMN user_id uuid REFERENCES public.users(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX pelanggan_user_id_idx ON public.pelanggan(user_id);

ALTER TABLE public.user_invitation
  ADD COLUMN pelanggan_id uuid REFERENCES public.pelanggan(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX user_invitation_pending_pelanggan_idx
  ON public.user_invitation(pelanggan_id)
  WHERE accepted_at IS NULL AND pelanggan_id IS NOT NULL;
