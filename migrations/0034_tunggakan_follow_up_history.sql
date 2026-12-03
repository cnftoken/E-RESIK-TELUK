CREATE TABLE IF NOT EXISTS tunggakan_tindak_lanjut (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tunggakan_id uuid NOT NULL REFERENCES tunggakan(id) ON DELETE RESTRICT,
  petugas_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  tanggal timestamptz NOT NULL,
  hasil varchar(80) NOT NULL,
  catatan text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tunggakan_tindak_lanjut_hasil_check
    CHECK (length(trim(hasil)) BETWEEN 1 AND 80),
  CONSTRAINT tunggakan_tindak_lanjut_catatan_check
    CHECK (length(trim(catatan)) BETWEEN 1 AND 2000)
);

CREATE INDEX IF NOT EXISTS tunggakan_tindak_lanjut_parent_date_idx
  ON tunggakan_tindak_lanjut (tunggakan_id, tanggal);

CREATE INDEX IF NOT EXISTS tunggakan_tindak_lanjut_petugas_idx
  ON tunggakan_tindak_lanjut (petugas_id);

CREATE OR REPLACE FUNCTION prevent_tunggakan_follow_up_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'tunggakan follow-up history is append-only';
END;
$$;

CREATE TRIGGER tunggakan_follow_up_append_only
BEFORE UPDATE OR DELETE ON tunggakan_tindak_lanjut
FOR EACH ROW
EXECUTE FUNCTION prevent_tunggakan_follow_up_mutation();
