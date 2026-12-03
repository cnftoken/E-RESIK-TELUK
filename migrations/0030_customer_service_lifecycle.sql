CREATE TYPE status_layanan_pelanggan AS ENUM (
  'menunggu_aktivasi',
  'aktif',
  'ditangguhkan',
  'nonaktif',
  'pindah'
);

ALTER TABLE pelanggan
  ADD COLUMN status_layanan status_layanan_pelanggan NOT NULL DEFAULT 'menunggu_aktivasi',
  ADD COLUMN tanggal_mulai_layanan date,
  ADD COLUMN tanggal_mulai_penagihan date,
  ADD COLUMN layanan_diaktifkan_pada timestamptz,
  ADD COLUMN layanan_diaktifkan_oleh uuid REFERENCES users(id) ON DELETE SET NULL;

-- Existing active customers keep their current service and billing eligibility.
-- New customers must be explicitly activated before they can enter invoice generation.
UPDATE pelanggan
SET
  status_layanan = CASE
    WHEN status = 'aktif' THEN 'aktif'::status_layanan_pelanggan
    WHEN status = 'pindah' THEN 'pindah'::status_layanan_pelanggan
    ELSE 'nonaktif'::status_layanan_pelanggan
  END,
  tanggal_mulai_layanan = CASE WHEN status = 'aktif' THEN tanggal_daftar::date ELSE NULL END,
  tanggal_mulai_penagihan = CASE WHEN status = 'aktif' THEN tanggal_daftar::date ELSE NULL END,
  layanan_diaktifkan_pada = CASE WHEN status = 'aktif' THEN created_at ELSE NULL END;

ALTER TABLE pelanggan
  ADD CONSTRAINT pelanggan_layanan_tanggal_valid CHECK (
    (status_layanan <> 'aktif' OR (tanggal_mulai_layanan IS NOT NULL AND tanggal_mulai_penagihan IS NOT NULL))
    AND (tanggal_mulai_layanan IS NULL OR tanggal_mulai_penagihan IS NULL OR tanggal_mulai_penagihan >= tanggal_mulai_layanan)
  );

CREATE INDEX pelanggan_status_layanan_idx ON pelanggan(status_layanan);
CREATE INDEX pelanggan_tanggal_mulai_penagihan_idx ON pelanggan(tanggal_mulai_penagihan)
  WHERE status_layanan = 'aktif';
