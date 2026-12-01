CREATE TABLE public.report_export_job (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  format varchar(10) NOT NULL,
  filters jsonb NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'queued',
  storage_key text,
  filename varchar(255),
  content_type varchar(120),
  row_count integer NOT NULL DEFAULT 0,
  error text,
  attempts integer NOT NULL DEFAULT 0,
  requested_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  completed_at timestamptz,
  expires_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT report_export_job_format_check CHECK (format IN ('csv', 'pdf', 'xlsx')),
  CONSTRAINT report_export_job_status_check CHECK (status IN ('queued', 'processing', 'completed', 'failed', 'expired')),
  CONSTRAINT report_export_job_row_count_check CHECK (row_count >= 0),
  CONSTRAINT report_export_job_attempts_check CHECK (attempts >= 0)
);

CREATE INDEX report_export_job_user_requested_idx
  ON public.report_export_job (user_id, requested_at DESC);
CREATE INDEX report_export_job_status_requested_idx
  ON public.report_export_job (status, requested_at);
CREATE INDEX report_export_job_expires_idx
  ON public.report_export_job (expires_at)
  WHERE expires_at IS NOT NULL;
