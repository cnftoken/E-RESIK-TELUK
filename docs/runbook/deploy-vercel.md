# Runbook: deployment Vercel

Acuan: PRD 11.1–11.12 dan AGENTS.md 5.4–5.8. Runbook ini tidak menjalankan deployment, menghubungkan proyek, mengubah environment, atau mempromosikan Production.

## Status kesiapan saat ini

**Deployment diblokir.** Jangan deploy sampai `pnpm check:readiness` lulus. Saat ini route cron PRD belum diimplementasikan, `vercel.json` belum memuat jadwal cron, dan build command belum menjalankan migrasi sebelum build. Kegagalan `check:vercel` adalah pengaman yang disengaja, bukan alasan untuk menonaktifkan checker.

## Gate sebelum deployment

Semua item berikut wajib hijau pada commit yang sama:

- [ ] Node.js 22 dan pnpm versi repository tersedia.
- [ ] `pnpm install --frozen-lockfile` berhasil.
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, dan `pnpm test` lulus.
- [ ] `pnpm check:env`, `pnpm check:consistency`, `pnpm check:db`, dan `pnpm check:bundle` lulus.
- [ ] `pnpm test:e2e:ci` lulus terhadap PostgreSQL lokal.
- [ ] `pnpm audit --audit-level=high` tidak menemukan kerentanan tinggi/kritis yang terbuka.
- [ ] `pnpm build` lulus.
- [ ] `pnpm check:vercel` lulus dengan route cron nyata, auth, idempotensi, schedule, maxDuration, security headers, dan urutan migrasi/build.
- [ ] Model domain, RBAC, pembayaran, serta invariant I-1 sampai I-7 telah selaras dengan PRD dan diuji.
- [ ] Anonimisasi Preview tersedia, diuji, dan menolak dijalankan pada Production.
- [ ] Runbook setup Neon dan restore sudah ditinjau.

Jangan mengubah `check:vercel` atau `ci:local` agar sekadar menghasilkan status hijau.

## Konfigurasi proyek

Setelah persetujuan eksplisit untuk menghubungkan layanan:

1. Hubungkan repository melalui Git integration Vercel pada proyek yang telah disetujui.
2. Atur Node.js 22.x.
3. Atur region function `sin1` sesuai `vercel.json`.
4. Gunakan install command `pnpm install --frozen-lockfile`.
5. Pastikan Build Command menjalankan `pnpm db:migrate` sebelum `pnpm build`. Perintah ini baru boleh diaktifkan setelah migrasi telah diuji pada branch Neon non-production dan target environment terjamin benar.
6. Hubungkan Neon dan Blob sesuai runbook masing-masing. Jangan memasukkan secret ke file atau konfigurasi repository.
7. Atur environment Preview dan Production secara terpisah. Preview wajib memakai `DB_DRIVER=neon`, `STORAGE_DRIVER=blob`, `NOTIF_DRIVER=dry-run`, dan secret enkripsi khusus Preview.
8. Jangan mengaktifkan cron sebelum seluruh handler, otorisasi, idempotensi, dan pengujian route tersedia.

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
4. Pastikan `NOTIF_DRIVER=provider` dan kredensial provider hanya tersedia di Production setelah provider dipilih serta diuji.
5. Jalankan deployment dari commit yang sudah diverifikasi.
6. Verifikasi health, login, transaksi uji yang disetujui, cron, audit, dan observabilitas.
7. Promosi atau rollback Production hanya dilakukan dengan persetujuan pemilik produk dan rencana pemulihan tertulis.

## Rollback

Rollback aplikasi tidak otomatis membatalkan migrasi database. Gunakan deployment rollback hanya jika schema kompatibel dengan versi aplikasi sebelumnya. Untuk perubahan schema yang tidak kompatibel, hentikan traffic tulis dan ikuti `restore-data.md`; jangan mengedit atau menghapus histori migrasi.
