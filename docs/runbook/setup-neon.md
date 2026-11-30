# Runbook: menyiapkan Neon

Dokumen ini menyiapkan koneksi Neon sesuai PRD 11.1–11.7 dan AGENTS.md 5.6–5.7. Langkah di sini adalah prosedur untuk operator; tidak ada koneksi atau perubahan resource eksternal yang dijalankan oleh pemeriksaan repository.

## Status kesiapan saat ini

**Jangan jalankan migrasi pada Neon dulu.** Gate kesiapan repository belum terbukti hijau. Model pembayaran belum memenuhi PRD 7.2–7.5 dan invariant I-1 sampai I-7, cron belum memiliki implementasi lengkap, serta checker Vercel masih fail-closed. Database Neon yang sudah ada harus diperlakukan sebagai database berisi data sampai inspeksi membuktikan sebaliknya.

## Prasyarat

- Persetujuan pemilik produk untuk menghubungkan layanan eksternal.
- Seluruh gate lokal `pnpm check:readiness` lulus.
- Backup dan prosedur restore sudah diuji.
- Branch database non-production khusus pengujian tersedia.
- Secret disimpan melalui pengelola environment, bukan file repository, shell history, atau issue.

## Prosedur

1. Buka proyek Vercel yang telah disetujui dan gunakan integrasi Neon melalui Marketplace sebagaimana keputusan PRD 11.2.
2. Pilih region Singapura (`aws-ap-southeast-1`). Jangan membuat proyek atau database baru jika resource yang dituju sudah ada.
3. Pastikan integrasi menyediakan dua URL untuk branch database yang sama:
   - `DATABASE_URL`: pooled URL untuk runtime aplikasi.
   - `DATABASE_URL_UNPOOLED`: direct/unpooled URL untuk migrasi.
4. Periksa host, nama database, branch, dan TLS kedua URL. URL pooled biasanya memiliki penanda pooler; jangan menyimpulkan hanya dari nama variabel.
5. Masukkan kedua URL ke environment Preview/Development yang ditujukan untuk branch uji. Jangan menyalin nilai Production ke Preview.
6. Tetapkan environment non-rahasia:
   - `DB_DRIVER=neon`
   - `NEXT_PUBLIC_APP_URL` dan `BETTER_AUTH_URL` sesuai URL environment
   - `APP_TIMEZONE=Asia/Jakarta`
   - `STORAGE_DRIVER=blob` dan token Blob yang sesuai bila pengujian upload sudah diaktifkan
   - `NOTIF_DRIVER=dry-run` untuk Preview
7. Generate `BETTER_AUTH_SECRET`, `ENCRYPTION_KEY`, dan `CRON_SECRET` secara terpisah. Gunakan kunci enkripsi Preview yang berbeda dari Production.
8. Buat/ pilih branch Neon non-production dari snapshot yang aman. Jangan gunakan branch default Production untuk validasi migrasi.
9. Jalankan inspeksi read-only pada branch uji: daftar tabel, enum, constraint, indeks, extension, dan jumlah baris. Simpan hasil audit tanpa data pribadi.
10. Jika database kosong, jalankan `pnpm db:migrate` hanya setelah gate readiness hijau. Runner menolak URL pooled dan menolak baseline pada schema aplikasi yang sudah ada tanpa histori migrasi.
11. Jalankan ulang `pnpm db:migrate` untuk membuktikan idempotensi, kemudian jalankan suite integrasi dengan `DB_DRIVER=neon`.
12. Bandingkan hasil integrasi Neon dengan PostgreSQL lokal. Semua invariant keuangan harus lulus sebelum Preview dipakai.
13. Catat branch, commit, nama migrasi, checksum, waktu, dan hasil verifikasi. Jangan mencatat URL koneksi atau secret.

## Pemeriksaan wajib sebelum mengizinkan migrasi

- [ ] `pnpm check:readiness` lulus pada commit yang akan diuji.
- [ ] Baseline dan seluruh migrasi sudah direview.
- [ ] Target adalah branch non-production yang benar.
- [ ] Backup branch uji tersedia dan restore sudah pernah diuji.
- [ ] Schema target sudah diinspeksi; tidak ada tabel/enum lama yang belum direkonsiliasi.
- [ ] Migrasi dua kali dan seluruh invariant lulus dengan driver Neon.
- [ ] Tidak ada secret atau data pribadi pada log CI.

## Pemulihan kegagalan

Jika migrasi gagal, jangan menghapus histori migrasi, mengubah checksum migrasi yang sudah diterapkan, menjalankan `drizzle-kit push`, atau menghapus schema secara manual. Simpan error SQL yang sudah disanitasi, hentikan deployment, dan perbaiki dengan migrasi baru yang direview pada branch uji.

## Larangan

- Jangan menjalankan migrasi langsung ke Production sebagai percobaan.
- Jangan menyalin data Production ke Preview tanpa anonimisasi yang diuji.
- Jangan menyimpan connection string di Git.
- Jangan mempromosikan Preview ke Production sebagai bagian dari runbook ini.
