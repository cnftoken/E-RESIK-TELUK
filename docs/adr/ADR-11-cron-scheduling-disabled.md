# ADR-11: Menonaktifkan penjadwalan cron otomatis

- Status: Accepted
- Date: 2026-12-01
- Decision owners: Product owner
- Related: PRD Lampiran C, AGENTS.md 5.4

## Context

Konfigurasi Vercel sebelumnya mendaftarkan empat cron job. Paket Vercel Hobby tidak mendukung konfigurasi jadwal yang dibutuhkan, dan pemilik produk menginstruksikan agar cron dinonaktifkan.

## Decision

- Hapus properti `crons` dari `vercel.json` sehingga Vercel tidak menjadwalkan job secara otomatis.
- Pertahankan route handler `/api/cron/*`, validasi `CRON_SECRET`, dan batas durasi fungsi agar implementasi tidak perlu dibangun ulang jika penjadwalan diaktifkan kembali.
- Jangan mengaktifkan Vercel Cron, QStash, atau scheduler eksternal tanpa instruksi eksplisit pemilik produk.
- Pemeriksaan statis `pnpm check:vercel` tetap memvalidasi route handler, otorisasi, dan `maxDuration`; konfigurasi tanpa jadwal diperlakukan sebagai scheduler nonaktif.
- Jadwal target dalam Lampiran C PRD tetap menjadi spesifikasi kebutuhan saat fitur penjadwalan diaktifkan kembali, bukan jadwal yang sedang berjalan.

## Consequences

- Generate tagihan terjadwal, penandaan tunggakan, pemrosesan outbox, dan pemeriksaan invariant tidak berjalan otomatis.
- Operasi yang bergantung pada job tersebut harus dijalankan melalui prosedur manual yang telah disetujui sampai penjadwalan diaktifkan kembali.
- Tidak ada perubahan pada endpoint cron maupun logika layanan pemrosesan.
