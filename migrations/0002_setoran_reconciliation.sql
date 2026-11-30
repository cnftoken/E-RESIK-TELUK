-- Setoran reconciliation upgrade. Safe to run after baseline migration.
ALTER TYPE setoran_status ADD VALUE IF NOT EXISTS 'selisih';
ALTER TABLE setoran
  ADD COLUMN IF NOT EXISTS total_disetor BIGINT,
  ADD COLUMN IF NOT EXISTS alasan_selisih TEXT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'setoran_total_disetor_nonnegative' AND conrelid = 'setoran'::regclass) THEN
    ALTER TABLE setoran ADD CONSTRAINT setoran_total_disetor_nonnegative
      CHECK (total_disetor IS NULL OR total_disetor >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'setoran_selisih_requires_reason' AND conrelid = 'setoran'::regclass) THEN
    ALTER TABLE setoran ADD CONSTRAINT setoran_selisih_requires_reason
      CHECK (total_disetor IS NULL OR total_disetor = total_nominal OR length(trim(coalesce(alasan_selisih, ''))) > 0);
  END IF;
END $$;

COMMENT ON COLUMN setoran.total_disetor IS
  'Jumlah uang tunai fisik yang diserahkan petugas; NULL untuk setoran lama yang belum direkonsiliasi.';
COMMENT ON COLUMN setoran.alasan_selisih IS
  'Alasan wajib ketika total uang fisik berbeda dari total pembayaran tunai tercatat.';
