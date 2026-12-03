CREATE TABLE IF NOT EXISTS pengeluaran_keuangan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buku_kas_id uuid NOT NULL REFERENCES buku_kas(id) ON DELETE RESTRICT,
  kas_transaksi_id uuid NOT NULL UNIQUE REFERENCES kas_transaksi(id) ON DELETE RESTRICT,
  jenis varchar(20) NOT NULL,
  kategori varchar(100) NOT NULL,
  tanggal date NOT NULL,
  periode varchar(7) NOT NULL,
  penerima varchar(255),
  nominal bigint NOT NULL,
  nomor_bukti varchar(100),
  keterangan varchar(500) NOT NULL,
  dicatat_oleh uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  dicatat_pada timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pengeluaran_keuangan_jenis_check
    CHECK (jenis IN ('operasional', 'gaji', 'lainnya')),
  CONSTRAINT pengeluaran_keuangan_nominal_positive
    CHECK (nominal > 0),
  CONSTRAINT pengeluaran_keuangan_periode_check
    CHECK (periode ~ '^[0-9]{4}-(0[1-9]|1[0-2])),
  CONSTRAINT pengeluaran_keuangan_gaji_fields_check
    CHECK (jenis <> 'gaji' OR (penerima IS NOT NULL AND length(btrim(penerima)) > 0)),
  CONSTRAINT pengeluaran_keuangan_tanggal_periode_check
    CHECK (to_char(tanggal, 'YYYY-MM') = periode)
);

CREATE INDEX IF NOT EXISTS pengeluaran_keuangan_periode_tanggal_idx
  ON pengeluaran_keuangan(periode, tanggal DESC);
CREATE INDEX IF NOT EXISTS pengeluaran_keuangan_jenis_idx
  ON pengeluaran_keuangan(jenis);
CREATE UNIQUE INDEX IF NOT EXISTS pengeluaran_keuangan_gaji_unik_idx
  ON pengeluaran_keuangan(periode, lower(btrim(penerima)))
  WHERE jenis = 'gaji';
),
  CONSTRAINT pengeluaran_keuangan_gaji_fields_check
    CHECK (jenis <> 'gaji' OR (penerima IS NOT NULL AND length(btrim(penerima)) > 0)),
  CONSTRAINT pengeluaran_keuangan_tanggal_periode_check
    CHECK (to_char(tanggal, 'YYYY-MM') = periode)
);

CREATE INDEX IF NOT EXISTS pengeluaran_keuangan_periode_tanggal_idx
  ON pengeluaran_keuangan(periode, tanggal DESC);
CREATE INDEX IF NOT EXISTS pengeluaran_keuangan_jenis_idx
  ON pengeluaran_keuangan(jenis);
CREATE UNIQUE INDEX IF NOT EXISTS pengeluaran_keuangan_gaji_unik_idx
  ON pengeluaran_keuangan(periode, lower(btrim(penerima)))
  WHERE jenis = 'gaji';
