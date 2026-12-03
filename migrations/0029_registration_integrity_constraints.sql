DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.user_registration_request'::regclass
      AND conname = 'user_registration_review_fields_check'
  ) THEN
    ALTER TABLE public.user_registration_request
      ADD CONSTRAINT user_registration_review_fields_check
      CHECK (
        (status = 'pending' AND user_id IS NOT NULL AND reviewed_by IS NULL AND reviewed_at IS NULL)
        OR (status = 'approved' AND user_id IS NOT NULL AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
        OR (status = 'rejected' AND user_id IS NULL AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.registration_attempt'::regclass
      AND conname = 'registration_attempt_count_check'
  ) THEN
    ALTER TABLE public.registration_attempt
      ADD CONSTRAINT registration_attempt_count_check CHECK (attempts >= 0);
  END IF;
END
$$;
