# Runbook: deployment Vercel

Acuan: PRD 11.1–11.12 dan AGENTS.md 5.4–5.8. Runbook ini tidak menjalankan deployment, menghubungkan proyek, mengubah environment, atau mempromosikan Production.

## Status kesiapan saat ini

**Deployment Production masih diblokir.** Project Vercel `e-resik-teluk` sudah terhubung ke repository GitHub `cnftoken/E-RESIK-TELUK`; domain `e-resik-teluk-app.vercel.app` terverifikasi dan private Blob store tersedia di `sin1`. Proyek Neon `E-RESIK-TELUK` di `aws-ap-southeast-1` sudah dihubungkan secara manual melalui environment variables Vercel. Production memakai branch utama Neon; Preview memakai branch `vercel-preview` yang terisolasi. URL runtime menggunakan role `e_resik_runtime` dan pooler, sedangkan `DATABASE_URL_UNPOOLED` menggunakan koneksi langsung owner untuk migrasi. Secret autentikasi, enkripsi, dan cron telah disimpan terpisah untuk Preview dan Production. Koneksi role telah diuji melalui query PostgreSQL, tetapi migrasi skema aplikasi belum dijalankan. Jadwal outbox adalah `0 * * * *` (sekali setiap jam pada menit ke-0 UTC), tetapi tidak didaftarkan sebagai Vercel Cron karena paket Hobby hanya mendukung jadwal harian. QStash sudah diinstal di akun tetapi belum ditautkan ke project dan variabel QStash masih kosong; seluruh cron tetap nonaktif sampai QStash terhubung dan schedule serta autentikasi endpoint dikonfigurasi. Migrasi aplikasi belum dijalankan. Deployment baru belum dapat dipicu karena Vercel menolak API deployment setelah batas gratis 100 deployment per 24 jam tercapai; coba kembali setelah jendela batas berakhir. Domain belum memiliki deployment terbaru yang siap.

## Gate sebelum deployment

Semua item berikut wajib hijau pada commit yang sama:

- [ ] Node.js 22 dan pnpm versi repository tersedia.
- [ ] `pnpm install --frozen-lockfile` berhasil.
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, dan `pnpm test` lulus.
- [ ] `pnpm check:env`, `pnpm check:consistency`, `pnpm check:db`, dan `pnpm check:bundle` lulus.
- [ ] `pnpm test:e2e:ci` lulus terhadap PostgreSQL lokal.
- [ ] `pnpm audit --audit-level=high` tidak menemukan kerentanan tinggi/kritis yang terbuka (CI terakhir menemukan 11 high dan 2 critical; perlu remediasi).
- [ ] `pnpm build` lulus.
- [ ] `pnpm check:vercel` lulus dengan route cron nyata, auth, idempotensi, schedule, maxDuration, security headers, dan urutan migrasi/build.
- [ ] Model domain, RBAC, pembayaran, serta invariant I-1 sampai I-7 telah selaras dengan PRD dan diuji.
- [ ] Anonimisasi Preview tersedia, diuji, dan menolak dijalankan pada Production.
- [ ] Runbook setup Neon dan restore sudah ditinjau.

Jangan mengubah `check:vercel` atau `ci:local` agar sekadar menghasilkan status hijau.

## Konfigurasi proyek

Setelah persetujuan eksplisit untuk menghubungkan layanan:

1. Repository `cnftoken/E-RESIK-TELUK` sudah terhubung melalui Git integration ke project `e-resik-teluk` pada branch `main`.
2. Atur Node.js 22.x.
3. Atur region function `sin1` sesuai `vercel.json`.
4. Gunakan install command `pnpm install --frozen-lockfile`.
5. Build Command menjalankan `pnpm db:migrate && pnpm db:bootstrap-admin && pnpm build`. Bootstrap akun Ketua bersifat no-op kecuali `SUPER_ADMIN_BOOTSTRAP=true`; gunakan variabel itu hanya pada deployment Production pertama, lalu hapus flag, email, dan password sementara setelah akun berhasil dibuat.
6. Private Vercel Blob store `e-resik-teluk-private` di region `sin1` sudah terhubung dan `BLOB_READ_WRITE_TOKEN` tersedia. Neon tetap harus diprovision/ditautkan ke project sebelum URL koneksi diisi. Jangan memasukkan secret ke file atau konfigurasi repository.
7. Atur environment Preview dan Production secara terpisah. Preview wajib memakai `DB_DRIVER=neon`, `STORAGE_DRIVER=blob`, `NOTIF_DRIVER=dry-run`, dan secret enkripsi khusus Preview.
8. Handler cron tersedia dan diperiksa oleh `check:vercel`, tetapi tidak dijalankan oleh Vercel Cron pada paket Hobby. Hubungkan QStash ke project, atur jadwal sesuai Lampiran C PRD, dan verifikasi signature sebelum mengaktifkan job. Sampai itu selesai, generate tagihan, tandai tunggakan, outbox, dan pemeriksaan invariant harus dianggap nonaktif.

## Urutan rilis Preview

1. Pilih commit yang telah melewati semua gate.
2. Pastikan branch Neon Preview berisi data anonim atau data seed sintetis; jangan memakai salinan data pribadi Production.
3. Jalankan migrasi pada branch Preview melalui pipeline yang telah direview.
4. Deploy Preview dari Git integration.
5. Periksa halaman utama, login/logout, role/permission, health endpoint, alur pembayaran uji, kuitansi, akses berkas, dan header keamanan.
6. Jalankan cron dengan secret uji hanya setelah handler terpasang. Uji request tanpa token (401), token salah (401), dan eksekusi berulang (hasil idempoten).
7. Periksa log dan error tanpa mengekspos NIK, token, connection string, atau isi kuitansi.
8. Catat URL Preview, commit SHA, migrasi, hasil uji, dan temuan.

## Rilis Production

1. Pastikan UAT dan checklist PRD 11.12 telah disetujui.
2. Pastikan backup terbaru tersedia dan prosedur restore telah diuji.
3. Pastikan environment Production memakai pooled URL runtime dan direct URL khusus migrasi.
4. `NOTIF_DRIVER=dry-run` dipakai sementara sampai penyedia email dipilih dan diuji. Notifikasi eksternal belum dikirim. Ubah ke `provider` dan sediakan `EMAIL_API_KEY` sebelum mengaktifkan pengiriman notifikasi Production.
5. Jalankan deployment dari commit yang sudah diverifikasi.
6. Verifikasi health, login, transaksi uji yang disetujui, cron, audit, dan observabilitas.
7. Promosi atau rollback Production hanya dilakukan dengan persetujuan pemilik produk dan rencana pemulihan tertulis.

## Rollback

Rollback aplikasi tidak otomatis membatalkan migrasi database. Gunakan deployment rollback hanya jika schema kompatibel dengan versi aplikasi sebelumnya. Untuk perubahan schema yang tidak kompatibel, hentikan traffic tulis dan ikuti `restore-data.md`; jangan mengedit atau menghapus histori migrasi.
