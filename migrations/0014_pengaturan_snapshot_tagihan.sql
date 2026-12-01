INSERT INTO public.settings (key, value, description)
VALUES (
  'umum',
  jsonb_build_object(
    'namaKelurahan', 'Kelurahan Teluk',
    'alamat', '',
    'kontak', '',
    'tanggalJatuhTempo', 10,
    'dendaAktif', false,
    'dendaPerPeriode', '0',
    'dendaMaksimum', '0',
    'namaBank', '',
    'nomorRekening', '',
    'namaPemilikRekening', '',
    'ambangPersetujuanPembatalan', '500000',
    'penandaTanganNama', '',
    'penandaTanganJabatan', '',
    'kopSurat', COALESCE(
      (SELECT value FROM public.settings WHERE key = 'kop_surat' LIMIT 1),
      'PEMERINTAH KELURAHAN TELUK'
    )
  )::text,
  'Pengaturan umum kelurahan dan konfigurasi tagihan'
)
ON CONFLICT (key) DO NOTHING;

ALTER TABLE public.tagihan
  ADD COLUMN IF NOT EXISTS pengaturan_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb;

UPDATE public.tagihan
SET pengaturan_snapshot = (
  SELECT value::jsonb FROM public.settings WHERE key = 'umum' LIMIT 1
)
WHERE pengaturan_snapshot = '{}'::jsonb;
