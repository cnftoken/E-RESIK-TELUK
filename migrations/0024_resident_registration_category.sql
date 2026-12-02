ALTER TABLE public.user_registration_request
  ADD COLUMN kategori_id uuid REFERENCES public.kategori(id) ON DELETE SET NULL;
