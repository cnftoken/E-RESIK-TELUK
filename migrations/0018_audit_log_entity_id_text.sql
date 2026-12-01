-- Audit entity IDs may be natural keys (such as settings.key) as well as UUIDs.
ALTER TABLE public.audit_log
  ALTER COLUMN entity_id TYPE text USING entity_id::text;
