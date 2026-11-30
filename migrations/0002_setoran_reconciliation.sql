-- Setoran reconciliation: recorded amount vs physical cash received.
-- Apply only after reviewing the target database and taking a backup.
ALTER TYPE setoran_status ADD VALUE IF NOT EXISTS 'selisih';

ALTER TABLE setoran
  ADD COLUMN IF NOT EXISTS total_disetor BIGINT,
  ADD COLUMN IF NOT EXISTS alasan_selisih TEXT;

ALTER TABLE setoran
  ADD CONSTRAINT setoran_total_disetor_nonnegative
    CHECK (total_disetor IS NULL OR total_disetor >= 0),
  ADD CONSTRAINT setoran_selisih_requires_reason
    CHECK (
      total_disetor IS NULL
      OR total_disetor = total_nominal
      OR length(trim(coalesce(alasan_selisih, ''))) > 0
    );

COMMENT ON COLUMN setoran.total_disetor IS
  'Jumlah uang tunai fisik yang diserahkan petugas; NULL untuk setoran lama yang belum direkonsiliasi.';
COMMENT ON COLUMN setoran.alasan_selisih IS
  'Alasan wajib ketika total uang fisik berbeda dari total pembayaran tunai tercatat.';
