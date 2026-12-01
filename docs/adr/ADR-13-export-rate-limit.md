# ADR-13: Rate limit ekspor laporan per pengguna

- Status: Accepted
- Date: 2026-12-01
- Decision owners: Product owner
- Related: FR-LAP-07, PRD Bagian 9.9, ADR-12

## Context

PRD mewajibkan rate limit pada ekspor, tetapi sebelumnya belum menetapkan kuota dan jendela waktunya. Pemilik produk menetapkan satu permintaan ekspor per pengguna setiap 15 menit. Aplikasi dapat berjalan pada beberapa instance sehingga pembatasan dalam memori tidak cukup.

## Decision

- Setiap pengguna terautentikasi dapat memulai paling banyak satu permintaan ekspor baru dalam jendela 15 menit.
- Batas diterapkan pada endpoint ekspor langsung (GET) dan endpoint permintaan ekspor (POST), setelah otorisasi dan validasi input.
- Status jendela disimpan pada tabel `report_export_rate_limit`, dengan satu baris per pengguna.
- PostgreSQL `INSERT ... ON CONFLICT DO UPDATE` dengan kondisi atomik menjadi otoritas pembatasan, sehingga permintaan bersamaan dan beberapa instance tidak dapat melewati kuota.
- Permintaan yang ditolak menerima HTTP 429 dan header `Retry-After`.
- Pemrosesan job, pemeriksaan status, riwayat, dan unduhan job yang sudah dibuat tidak dihitung sebagai permintaan ekspor baru.

## Alternatives considered

- Rate limit berbasis memori per instance: ditolak karena tidak konsisten lintas instance dan hilang saat proses restart.
- Menggunakan tabel login attempt: ditolak karena siklus hidup dan semantik keamanan berbeda dari rate limit ekspor.

## Consequences

- Migrasi `0017_report_export_rate_limit.sql` wajib diterapkan sebelum route ekspor digunakan.
- Satu permintaan ekspor per 15 menit berlaku konsisten lintas instance.
- Pengguna menerima waktu tunggu melalui respons 429 dan dapat melanjutkan setelah jendela berakhir.
