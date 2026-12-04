CREATE OR REPLACE FUNCTION prevent_tunggakan_follow_up_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'tunggakan follow-up history is append-only';
END;
$$;

DROP TRIGGER IF EXISTS tunggakan_follow_up_append_only ON tunggakan_tindak_lanjut;
CREATE TRIGGER tunggakan_follow_up_append_only
BEFORE UPDATE OR DELETE ON tunggakan_tindak_lanjut
FOR EACH ROW
EXECUTE FUNCTION prevent_tunggakan_follow_up_mutation();
