# Runbook: deployment Vercel

Acuan: PRD 11.1–11.12 dan AGENTS.md 5.4–5.8. Runbook ini tidak menjalankan deployment, menghubungkan proyek, mengubah environment, atau mempromosikan Production.

## Status kesiapan saat ini

**Aplikasi belum siap operasional.** Project Vercel `e-resik-teluk` terhubung ke repository `cnftoken/E-RESIK-TELUK`. Integrasi Neon sudah tersedia dan environment Preview diarahkan ke branch Neon `dev`, sedangkan Production tetap diarahkan ke branch `main`. Pada snapshot audit 1 Desember 2026, kedua branch memiliki 18 migrasi dan 37 tabel publik, tetapi masing-masing masih memiliki 0 pengguna. Workspace kini menambahkan migrasi `0019` dan `0020`; keduanya belum diterapkan atau diverifikasi pada branch Neon. Konfigurasi environment telah diperiksa, namun koneksi dari runtime aplikasi setelah perubahan environment belum diuji. Jangan arahkan pengguna ke aplikasi untuk transaksi nyata.

Commit `2b6a1cea4cb25eacd428e8cbfbccf2084fa92eb3` memiliki status Vercel `success`. Pemeriksaan GitHub pada commit tersebut tidak mengembalikan workflow run CI, sehingga status itu bukan bukti bahwa seluruh quality gate repository lulus. `pnpm check:readiness`, suite integrasi `DB_DRIVER=neon`, E2E, audit dependensi, dan pengujian runtime masih belum terverifikasi. Jangan menyatakan aplikasi siap deploy sebelum bukti gate tersebut tersedia.

Seluruh jadwal cron dinonaktifkan atas instruksi pemilik produk dengan menghapus `crons` dari `vercel.json`. Handler `/api/cron/*` yang masih digunakan untuk pemeliharaan tetap dilindungi `CRON_SECRET`, tetapi tidak dijalankan otomatis. Jangan mengaktifkan scheduler Vercel, QStash, atau scheduler eksternal sampai ada instruksi eksplisit. Pengiriman notifikasi otomatis melalui email, WhatsApp, atau SMS tidak tersedia pada rilis ini. Anonimisasi Preview dan backup logis terjadwal juga belum tersedia. Seluruh kondisi ini harus ditutup sebelum gate deployment dinyatakan lulus.

Informasi status ini adalah snapshot audit 1 Desember 2026. Perbarui bagian ini setelah perubahan infrastruktur atau hasil CI/deployment baru; jangan menganggap status historis sebagai status real-time.

## Gate sebelum deployment

Semua item berikut wajib hijau pada commit yang sama:

- [ ] Node.js 22.22.2 atau lebih baru pada major 22 dan pnpm versi repository tersedia.
- [ ] `pnpm install --frozen-lockfile` berhasil.
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, dan `pnpm test` lulus.
- [ ] `pnpm check:env`, `pnpm check:consistency`, `pnpm check:db`, dan `pnpm check:bundle` lulus.
- [ ] `pnpm test:e2e:ci` lulus terhadap PostgreSQL lokal.
- [ ] `pnpm audit --audit-level=high` tidak menemukan kerentanan tinggi/kritis yang terbuka (CI terakhir menemukan 11 high dan 2 critical; perlu remediasi).
- [ ] `pnpm build` lulus.
- [ ] `pnpm check:vercel` lulus dengan penjadwalan otomatis nonaktif, route pemeliharaan, auth, idempotensi, maxDuration, security headers, dan urutan migrasi/build.
- [ ] Model domain, RBAC, pembayaran, serta invariant I-1 sampai I-7 telah selaras dengan PRD dan diuji.
- [ ] Anonimisasi Preview tersedia, diuji, dan menolak dijalankan pada Production.
- [ ] Runbook setup Neon dan restore sudah ditinjau.

Jangan mengubah `check:vercel` atau `ci:local` agar sekadar menghasilkan status hijau.

## Konfigurasi proyek

Setelah persetujuan eksplisit untuk menghubungkan layanan:

1. Repository `cnftoken/E-RESIK-TELUK` sudah terhubung melalui Git integration ke project `e-resik-teluk` pada branch `main`.
2. Atur Node.js 22.x; pastikan runtime yang dipilih memenuhi minimum 22.22.2 sesuai `engines.node`.
3. Atur region function `sin1` sesuai `vercel.json`.
4. Gunakan install command `pnpm install --frozen-lockfile`.
5. Build Command menjalankan `pnpm db:migrate && pnpm build`. Setelah deployment pertama tersedia dan migrasi selesai, operator membuat akun Ketua melalui `/setup`. Halaman hanya aktif saat belum ada pengguna; jangan mengaktifkan signup publik atau menyimpan password bootstrap di environment build.
6. Private Vercel Blob store `e-resik-teluk-private` di region `sin1` sudah terhubung dan `BLOB_READ_WRITE_TOKEN` tersedia. Neon tetap harus diprovision/ditautkan ke project sebelum URL koneksi diisi. Jangan memasukkan secret ke file atau konfigurasi repository.
7. Atur environment Preview dan Production secara terpisah. Preview wajib memakai `DB_DRIVER=neon`, `STORAGE_DRIVER=blob`, dan secret enkripsi khusus Preview.
8. Route pemeliharaan tersedia dan diperiksa oleh `check:vercel`, tetapi seluruh penjadwalan otomatis sengaja dinonaktifkan. `vercel.json` tidak memiliki properti `crons`; jangan menghubungkan QStash atau scheduler eksternal. Generate tagihan, penandaan tunggakan, dan pemeriksaan invariant hanya dapat dipicu secara eksplisit; worker notifikasi/outbox telah dihapus.

## Urutan rilis Preview

1. Pilih commit yang telah melewati semua gate.
2. Pastikan branch Neon Preview berisi data anonim atau data seed sintetis; jangan memakai salinan data pribadi Production.
3. Jalankan migrasi pada branch Preview melalui pipeline yang telah direview.
4. Deploy Preview dari Git integration.
5. Periksa halaman utama, login/logout, role/permission, health endpoint, alur pembayaran uji, kuitansi, akses berkas, dan header keamanan.
6. Jangan menjalankan scheduler otomatis. Uji route pemeliharaan secara lokal dengan request tanpa token (401), token salah (401), dan eksekusi berulang (hasil idempoten).
7. Periksa log dan error tanpa mengekspos NIK, token, connection string, atau isi kuitansi.
8. Catat URL Preview, commit SHA, migrasi, hasil uji, dan temuan.

## Rilis Production

1. Pastikan UAT dan checklist PRD 11.12 telah disetujui.
2. Pastikan backup terbaru tersedia dan prosedur restore telah diuji.
3. Pastikan environment Production memakai pooled URL runtime dan direct URL khusus migrasi.
4. Jangan menambahkan kredensial penyedia email, WhatsApp, atau SMS. Pengiriman notifikasi otomatis tidak termasuk dalam rilis ini.
5. Jalankan deployment dari commit yang sudah diverifikasi.
6. Verifikasi health, login, transaksi uji yang disetujui, cron, audit, dan observabilitas.
7. Promosi atau rollback Production hanya dilakukan dengan persetujuan pemilik produk dan rencana pemulihan tertulis.

## Rollback

Rollback aplikasi tidak otomatis membatalkan migrasi database. Gunakan deployment rollback hanya jika schema kompatibel dengan versi aplikasi sebelumnya. Untuk perubahan schema yang tidak kompatibel, hentikan traffic tulis dan ikuti `restore-data.md`; jangan mengedit atau menghapus histori migrasi.
