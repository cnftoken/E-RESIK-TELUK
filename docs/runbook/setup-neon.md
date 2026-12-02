# Runbook: menyiapkan Neon

Dokumen ini menyiapkan koneksi Neon sesuai PRD 11.1–11.7 dan AGENTS.md 5.6–5.7. Langkah di sini adalah prosedur untuk operator; tidak ada koneksi atau perubahan resource eksternal yang dijalankan oleh pemeriksaan repository.

## Status kesiapan saat ini (1 Desember 2026)

Neon `E-RESIK-TELUK` di region `aws-ap-southeast-1` menggunakan PostgreSQL 18.7. Branch `main` adalah database Production; branch `dev` adalah target Preview dan dibuat dari snapshot `main` pada 1 Desember 2026 pukul 14:42:50 UTC. Pemeriksaan read-only terakhir pada kedua branch memastikan masing-masing memiliki 18 migrasi sampai `0017_report_export_rate_limit.sql`, 37 tabel publik, dan baris pengaturan default `settings.key='umum'`. `public.users` masih 0 baris pada kedua branch; belum ada akun yang dapat digunakan untuk login. Jangan menganggap kondisi ini sebagai kegagalan migrasi atau mengisi data pelanggan/keuangan contoh.

Environment Vercel `e-resik-teluk` sudah memiliki `DATABASE_URL` pooled dan `DATABASE_URL_UNPOOLED` direct untuk Preview yang diarahkan ke branch `dev`. Kedua variabel Production tetap terpasang terpisah dan tidak ditimpa; Production tetap menggunakan branch `main`. `DB_DRIVER=neon`, `STORAGE_DRIVER=blob`, `APP_TIMEZONE=Asia/Jakarta`, secret auth/enkripsi/cron, serta token Blob tersedia pada environment terkait. Verifikasi ini membuktikan konfigurasi environment dan akses SQL read-only ke Neon, bukan pengujian koneksi dari runtime aplikasi Vercel.

Jangan menjalankan `pnpm check:db` terhadap branch Neon `dev` atau `main`, karena skrip tersebut menghapus dan membangun ulang schema dan hanya boleh memakai database lokal disposable. Suite integrasi `DB_DRIVER=neon` masih harus dijalankan pada branch `dev` setelah seluruh gate readiness lulus.

Perlindungan backup Production masih menjadi penghalang operasional: pembuatan snapshot manual ditolak karena batas snapshot paket telah tercapai, dan API Neon menyatakan pembuatan jadwal backup otomatis tidak tersedia untuk proyek ini. Riwayat point-in-time saat ini hanya 6 jam. Branch `main` juga belum dapat diaktifkan sebagai protected branch karena batas jumlah protected branch pada paket. Sebelum data operasional dimasukkan, siapkan backup logis terenkripsi di luar Neon dan prosedur restore yang diuji, atau tingkatkan paket Neon agar snapshot dan proteksi branch tersedia. Jangan menghapus snapshot lama secara otomatis untuk memaksakan pembuatan snapshot baru.

Akun Ketua pertama dibuat terpisah dari migrasi melalui `pnpm db:bootstrap-admin`, dengan kredensial sementara yang disediakan operator. Jangan membuat akun atau data domain dengan kredensial/data tebakan. Better Auth self-managed tetap menjadi provider autentikasi; jangan aktifkan Neon Managed Auth.

## Prasyarat

- Persetujuan pemilik produk untuk menghubungkan layanan eksternal.
- Seluruh gate lokal `pnpm check:readiness` lulus.
- Backup dan prosedur restore sudah diuji.
- Branch database non-production khusus pengujian tersedia.
- Secret disimpan melalui pengelola environment, bukan file repository, shell history, atau issue.

## Prosedur

1. Hubungkan aplikasi Neon di ChatGPT agar operasi provisioning dan inspeksi Neon tersedia. Pada Vercel, pilih integrasi Neon Marketplace yang sudah terpasang dan tautkan resource Neon yang benar ke project `e-resik-teluk`; jangan membuat database baru bila database target yang sudah ada dapat diidentifikasi.
2. Gunakan region Singapura (`aws-ap-southeast-1`, Vercel region `sin1`). Pastikan nama project, database, branch, owner, dan data yang sudah ada sebelum membuat resource.
3. Pastikan integrasi menyediakan dua URL untuk branch database yang sama:
   - `DATABASE_URL`: pooled URL untuk runtime aplikasi.
   - `DATABASE_URL_UNPOOLED`: direct/unpooled URL untuk migrasi.
4. Periksa host, nama database, branch, dan TLS kedua URL. URL pooled biasanya memiliki penanda pooler; jangan menyimpulkan hanya dari nama variabel.
   - Pastikan URL pooled tidak membawa parameter `options` untuk `statement_timeout` atau parameter startup PostgreSQL lain yang tidak didukung PgBouncer. Gunakan konfigurasi yang kompatibel dengan transaction pooling.
5. Masukkan pooled dan direct URL ke environment Vercel yang sesuai setelah branch Neon non-production dipastikan benar. Jangan menyalin URL atau secret Production ke Preview.
6. `STORAGE_DRIVER=blob` dan `BLOB_READ_WRITE_TOKEN` sudah dikonfigurasi melalui private Blob store Vercel. Tetapkan environment non-rahasia lain:
   - `DB_DRIVER=neon`
   - `NEXT_PUBLIC_APP_URL` dan `BETTER_AUTH_URL` sesuai URL environment
   - `APP_TIMEZONE=Asia/Jakarta`
   - `STORAGE_DRIVER=blob` dan token Blob yang sesuai bila pengujian upload sudah diaktifkan
7. Generate `BETTER_AUTH_SECRET`, `ENCRYPTION_KEY`, dan `CRON_SECRET` secara terpisah. Gunakan kunci enkripsi Preview yang berbeda dari Production.
8. Buat/ pilih branch Neon non-production dari snapshot yang aman. Jangan gunakan branch default Production untuk validasi migrasi.
9. Jalankan inspeksi read-only pada branch uji: daftar tabel, enum, constraint, indeks, extension, dan jumlah baris. Simpan hasil audit tanpa data pribadi.
10. Jika database kosong, jalankan `pnpm db:migrate` hanya setelah gate readiness hijau. Runner menolak URL pooled dan menolak baseline pada schema aplikasi yang sudah ada tanpa histori migrasi.
11. Jalankan ulang `pnpm db:migrate` untuk membuktikan idempotensi, kemudian jalankan suite integrasi dengan `DB_DRIVER=neon`.
12. Bandingkan hasil integrasi Neon dengan PostgreSQL lokal. Semua invariant keuangan harus lulus sebelum Preview dipakai.
13. Catat branch, commit, nama migrasi, checksum, waktu, dan hasil verifikasi. Jangan mencatat URL koneksi atau secret.
14. Setelah migration dan deployment awal selesai, buat akun Ketua pertama melalui `/setup`; halaman hanya tersedia jika database belum memiliki pengguna. Untuk bootstrap offline, `pnpm db:bootstrap-admin` tetap dapat digunakan dengan kredensial sementara yang disediakan operator. Jangan menaruh password di repository atau log dan hapus variabel sementara setelah bootstrap.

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
