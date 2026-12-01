# Runbook: menyiapkan Neon

Dokumen ini menyiapkan koneksi Neon sesuai PRD 11.1–11.7 dan AGENTS.md 5.6–5.7. Langkah di sini adalah prosedur untuk operator; tidak ada koneksi atau perubahan resource eksternal yang dijalankan oleh pemeriksaan repository.

## Status kesiapan saat ini

**Jangan jalankan migrasi pada Neon dulu.** Proyek Neon `E-RESIK-TELUK` tersedia di region `aws-ap-southeast-1` (PostgreSQL 18), dan project Vercel `e-resik-teluk` terhubung ke repository `cnftoken/E-RESIK-TELUK`. Koneksi Neon untuk Production dan Preview telah dikonfigurasi: Production menggunakan branch utama, sedangkan Preview menggunakan branch terisolasi. Runtime memakai role `e_resik_runtime` melalui pooler dan migrasi memakai koneksi langsung owner. Secret autentikasi, enkripsi, dan cron telah disimpan terpisah untuk Preview dan Production. Tidak ada connection string atau nilai secret yang dicatat di repository. Pemeriksaan read-only terakhir pada 1 Desember 2026 menemukan bahwa schema `public` di kedua branch belum berisi tabel aplikasi E-RESIK; hanya tabel internal `neon_auth` yang tersedia. Karena itu, migrasi aplikasi belum dijalankan dan koneksi berhasil tidak boleh dianggap sebagai bukti kesiapan skema. Deployment Vercel terbaru tertahan oleh batas jumlah deployment akun; hal ini bukan alasan untuk melewati gate readiness. Untuk login, gunakan Better Auth self-managed yang sudah ada pada aplikasi; jangan aktifkan Neon Managed Auth karena itu akan mengganti provider autentikasi. Perbarui snapshot ini setelah pemeriksaan infrastruktur berikutnya.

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
5. Masukkan pooled dan direct URL ke environment Vercel yang sesuai setelah branch Neon non-production dipastikan benar. Jangan menyalin URL atau secret Production ke Preview.
6. `STORAGE_DRIVER=blob` dan `BLOB_READ_WRITE_TOKEN` sudah dikonfigurasi melalui private Blob store Vercel. Tetapkan environment non-rahasia lain:
   - `DB_DRIVER=neon`
   - `NEXT_PUBLIC_APP_URL` dan `BETTER_AUTH_URL` sesuai URL environment
   - `APP_TIMEZONE=Asia/Jakarta`
   - `STORAGE_DRIVER=blob` dan token Blob yang sesuai bila pengujian upload sudah diaktifkan
   - `NOTIF_DRIVER=dry-run` untuk Preview dan Production sampai provider notifikasi dipilih
7. Generate `BETTER_AUTH_SECRET`, `ENCRYPTION_KEY`, dan `CRON_SECRET` secara terpisah. Gunakan kunci enkripsi Preview yang berbeda dari Production.
8. Buat/ pilih branch Neon non-production dari snapshot yang aman. Jangan gunakan branch default Production untuk validasi migrasi.
9. Jalankan inspeksi read-only pada branch uji: daftar tabel, enum, constraint, indeks, extension, dan jumlah baris. Simpan hasil audit tanpa data pribadi.
10. Jika database kosong, jalankan `pnpm db:migrate` hanya setelah gate readiness hijau. Runner menolak URL pooled dan menolak baseline pada schema aplikasi yang sudah ada tanpa histori migrasi.
11. Jalankan ulang `pnpm db:migrate` untuk membuktikan idempotensi, kemudian jalankan suite integrasi dengan `DB_DRIVER=neon`.
12. Bandingkan hasil integrasi Neon dengan PostgreSQL lokal. Semua invariant keuangan harus lulus sebelum Preview dipakai.
13. Catat branch, commit, nama migrasi, checksum, waktu, dan hasil verifikasi. Jangan mencatat URL koneksi atau secret.
14. Buat akun Ketua pertama hanya melalui `pnpm db:bootstrap-admin` dengan `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, dan `SUPER_ADMIN_NAME` yang disediakan sementara oleh operator. Jangan menaruh password tersebut di repository atau log; hapus variabel sementara setelah bootstrap.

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
