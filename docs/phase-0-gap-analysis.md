# Fase 0 — audit kesenjangan terhadap PRD

Status audit: 1 Desember 2026  
Acuan normatif: `docs/PRD.md` Bagian 11, 14; `AGENTS.md` Bagian 3–5 dan 10–13.

Dokumen ini adalah catatan kerja implementasi, bukan perubahan kebutuhan produk. PRD tetap menjadi sumber kebenaran.

## Kriteria Fase 0

Fase 0 dinyatakan selesai hanya jika fondasi lokal, kontrak adapter, konfigurasi lingkungan, migrasi dan seed lokal, pemeriksaan Vercel statis, quality gates, serta runbook dapat dijalankan dan dibuktikan tanpa koneksi layanan eksternal.

## Temuan dan status

| Area                 | Kriteria PRD                                                         | Kondisi repository saat audit                                                                                                                                                                                                                                 | Status  |
| -------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Framework            | Next.js 16.3 atau patch yang disetujui                               | package.json masih Next.js ^15.3.0 dan React 18                                                                                                                                                                                                               | GAP     |
| TypeScript           | strict                                                               | strict aktif; cakupan gate belum dibuktikan                                                                                                                                                                                                                   | PARSIAL |
| Lint dan format      | ESLint dan Prettier                                                  | konfigurasi ada; gate belum dijalankan                                                                                                                                                                                                                        | PARSIAL |
| Unit test            | Vitest                                                               | konfigurasi dan dependency ada; cakupan dan gate belum dibuktikan                                                                                                                                                                                             | PARSIAL |
| E2E                  | Playwright                                                           | dua smoke test untuk halaman login dan konektivitas database ditambahkan, serta retry dinonaktifkan; belum dieksekusi                                                                                                                                         | PARSIAL |
| Environment          | sinkron dua arah dengan PRD 11.4                                     | `src/env.ts` dan `.env.example` kini memuat seluruh nama variabel yang sama, termasuk `NEXT_PUBLIC_APP_URL` dan `SENTRY_DSN`; pemeriksaan runtime belum dijalankan                                                                                            | PARSIAL |
| Validasi secret      | base64 harus decode menjadi 32 byte                                  | `ENCRYPTION_KEY` kini memvalidasi Base64 kanonis dan hasil decode tepat 32 byte; unit test ditambahkan tetapi belum dijalankan                                                                                                                                | PARSIAL |
| Database adapter     | pg lokal dan Neon deploy di balik adapter                            | adapter pg dan Neon kini berada di modul terpisah dan dimuat sesuai `DB_DRIVER`; runtime test kedua adapter belum dijalankan                                                                                                                                  | PARSIAL |
| Pool runtime         | max 5 dan statement_timeout 15 detik                                 | pool kini dibatasi max 5 dan memakai `options=-c statement_timeout=15000`; belum tervalidasi melalui runtime test                                                                                                                                             | PARSIAL |
| Migrasi              | runtime tidak memakai pooled URL; migrasi wajib unpooled             | `scripts/migrate.ts` dan `drizzle.config.ts` kini menolak fallback pooled; belum diuji terhadap PostgreSQL                                                                                                                                                    | PARSIAL |
| Migration toolchain  | satu jalur migrasi yang konsisten                                    | ADR-09 dan PRD 11.6 menetapkan `migrations/*.sql` plus custom checksum runner sebagai satu-satunya jalur; perintah alternatif Drizzle Kit dihapus, runtime test masih pending                                                                                 | PARSIAL |
| Migrasi baseline     | migrasi dari kosong dan idempoten                                    | baseline, custom runner checksum, dan uji idempotensi dua kali tersedia; belum ada bukti PostgreSQL lokal dan runner belum memverifikasi seluruh schema PRD                                                                                                   | GAP     |
| Constraint           | seluruh constraint PRD 7.5 diuji                                     | migrasi `0003` menambah check, indeks gabungan, GIN trigram, dan audit append-only; `check-db` menguji pelanggaran constraint, tetapi belum dieksekusi dan beberapa nama/entitas schema masih berbeda dari PRD 7.3/7.5                                        | PARSIAL |
| Seed                 | data konsisten I-1 sampai I-7                                        | seed destruktif dihapus beserta command-nya; seed aman belum tersedia sampai model dan invariant PRD diselaraskan                                                                                                                                             | GAP     |
| Storage adapter      | local filesystem dan Vercel Blob                                     | kontrak env sudah membedakan local/blob, tetapi adapter penyimpanan dan alur upload privat belum tersedia                                                                                                                                                     | GAP     |
| Notification adapter | outbox, provider email, WhatsApp fase 2                              | kontrak env sudah membedakan dry-run/provider, tetapi worker outbox dan provider email belum tersedia                                                                                                                                                         | GAP     |
| Domain/schema        | tabel, kolom, enum, dan relasi sesuai PRD 7.2–7.4                    | migrasi 0004–0006 menambahkan alokasi pembayaran, ledger kredit append-only, relasi setoran pembayaran, status/metode PRD, rekonsiliasi pembayaran lama, dan guard distribusi/immutability; tabel domain lain serta perbedaan nama/status masih belum selaras | PARSIAL |
| Role model           | delapan peran PRD Bagian 4.1–4.2 dan Lampiran B                      | domain aplikasi masih memakai empat role generik (`SUPER_ADMIN`, `ADMIN`, `PETUGAS`, `WARGA`); tidak ada pemetaan permission yang disetujui                                                                                                                   | GAP     |
| Vercel config        | region sin1, headers, cron route, schedule, build order diverifikasi | `vercel.json` kini memuat region `sin1`, frozen pnpm install, dan security headers; checker fail-closed sudah memeriksa cron/build contract, tetapi konfigurasi cron dan build order masih belum lengkap                                                      | PARSIAL |
| Cron                 | empat job PRD harus punya implementasi idempoten                     | tiga handler 501 yang tidak melakukan pekerjaan telah dihapus agar tidak ada stub; route PRD dan implementasi job belum tersedia                                                                                                                              | GAP     |
| CI lokal             | gate lint, typecheck, format, test, DB                               | `ci:local` mencakup lint, typecheck, format, unit test, check-env, check-vercel, consistency, check-db, Playwright smoke, audit dependensi, build, dan bundle scan; belum dijalankan                                                                          | PARSIAL |
| CI remote            | pipeline otomatis                                                    | `.github/workflows/ci.yml` ditambahkan dengan PostgreSQL 16 disposable, Node 22, pnpm 9.12, quality gates, build, dan bundle scan; run CI belum muncul/terkonfirmasi                                                                                          | PARSIAL |
| Runbook              | setup Neon, deploy, restore, rotasi kunci                            | empat runbook telah dibuat; rotasi kunci tetap diblokir sampai dukungan keyring multi-versi dan backfill tersedia                                                                                                                                             | GAP     |
| Keputusan fase 0     | pemilik akun, paket, anonimisasi preview                             | keputusan 11–13 di PRD Bagian 16 belum tercatat sebagai disetujui                                                                                                                                                                                             | OPEN    |

## Urutan irisan implementasi

1. F0-01 — Baseline toolchain: versi framework, package manager, strict TypeScript, ESLint, Prettier, Vitest, Playwright, dan CI.
2. F0-02 — Environment contract: sinkronisasi PRD 11.4, validasi secret yang benar, pemeriksaan import server-only, dan test.
3. F0-03 — Adapter database: pisahkan adapter pg/Neon, konfigurasi pool dan timeout, migrasi unpooled-only.
4. F0-04 — Migrasi dan seed lokal: test dari database kosong, idempotensi, enum, seluruh constraint, dan invariant I-1 sampai I-7.
5. F0-05 — Kontrak Vercel: validasi JSON, region, headers, cron schedules, auth, idempotensi, maxDuration, build order.
6. F0-06 — Quality gates dan dokumentasi: consistency scanner, bundle scan yang fail-closed, CI, runbook lokal dan deploy.
7. F0-07 — Validasi penuh: jalankan seluruh gate sesuai urutan PRD dan lampirkan hasil aktual.

## Batasan kerja

- Tidak menghubungkan atau mengubah resource Vercel/Neon.
- Tidak menjalankan migrasi, seed, atau reset terhadap database eksternal.
- Tidak mengaktifkan cron sebelum job benar-benar diimplementasikan dan diuji.
- Tidak menaikkan versi framework tanpa memperbarui lockfile dan menjalankan seluruh gate.
- Tidak menyatakan Fase 0 selesai sebelum seluruh kriteria dan quality gate terbukti.

## Progress implementasi — 1 Desember 2026

### F0-01: pipeline kualitas (parsial)

- [x] Sinkronkan perubahan PR #1 ke `main` melalui commit `f45b3d2`; tree merge sebelumnya tidak membawa perubahan file dari head PR. Periksa ulang branch `main` setelah sinkronisasi.

- [x] Tambahkan workflow GitHub Actions pada `.github/workflows/ci.yml`.
- [x] Sediakan PostgreSQL 16 sebagai service CI dengan database khusus `e_resik_teluk_test`.
- [x] Pin Node.js 22 dan pnpm 9.12.0 sesuai kontrak repository.
- [x] Satukan quality gates lokal di `pnpm ci:local`: lint, typecheck, format, unit test, environment check, Vercel check, consistency check, migrasi database disposable, Playwright smoke tests, audit dependensi, build, dan bundle scan.
- [x] Tambahkan smoke test Playwright untuk halaman login dan health endpoint dengan PostgreSQL lokal.
- [x] Nonaktifkan retry E2E agar kegagalan tidak tertutup oleh percobaan ulang.
- [x] Jalankan build dan pemindaian bundle setelah quality gates.
- [ ] Jalankan dan buktikan workflow pada GitHub Actions. Status checks GitHub Actions belum tersedia untuk commit terakhir. Belum ada workflow run yang dapat diverifikasi untuk commit workflow.
- [ ] Selaraskan Next.js ke versi PRD 16.3 beserta React, ESLint config, lockfile, dan kompatibilitas plugin; belum dilakukan karena lingkungan ini tidak menyediakan package manager untuk menghasilkan dan menguji lockfile secara benar.
- [ ] Jalankan semua quality gates dan perbaiki temuan aktual.

Validasi lokal belum dapat dijalankan pada lingkungan eksekusi saat ini: Node.js 22 tersedia, tetapi pnpm tidak terpasang, unduhan Corepack dari registry.npmjs.org gagal karena DNS/network, dan Docker tidak tersedia. Karena itu tidak ada klaim lint, typecheck, test, migration, atau build lulus.

Workflow menggunakan database service ephemeral milik runner GitHub Actions. Pemeriksaan database mereset schema hanya pada database tersebut dengan nama berakhiran `_test`; tidak memakai database Neon atau Production.

### F0-02: kontrak environment (parsial)

- [x] Selaraskan nama environment PRD 11.4, termasuk `NEXT_PUBLIC_APP_URL` dan `SENTRY_DSN`.
- [x] Hilangkan `APP_URL` yang bukan nama variabel PRD dan gunakan `NEXT_PUBLIC_APP_URL` untuk trusted origin Better Auth.
- [x] Validasi `ENCRYPTION_KEY` sebagai Base64 kanonis yang menghasilkan tepat 32 byte.
- [x] Wajibkan URL aplikasi dan URL Better Auth dinyatakan eksplisit.
- [x] Wajibkan pooled dan unpooled database URL pada mode production, termasuk Preview yang memakai `NODE_ENV=production`; nilai lokal hanya menjadi default di luar production.
- [x] Normalisasi variabel integrasi opsional yang kosong menjadi `undefined`, agar `.env.example` dapat disalin tanpa mengisi token integrasi yang tidak digunakan.
- [x] Validasi konfigurasi Vercel: Neon + Blob + CRON_SECRET pada Preview/Production; email provider hanya Production; Preview wajib dry-run tanpa kredensial provider.
- [x] Jadikan `check:env` membandingkan kunci schema dengan `.env.example` dua arah dan memeriksa akses secret langsung dari UI source.
- [x] Tambahkan unit test untuk kunci enkripsi, URL aplikasi, dan database production.
- [ ] Jalankan unit test dan `pnpm check:env` pada runner; belum ada hasil eksekusi terverifikasi.
- [ ] Audit seluruh import graph client/server untuk memastikan tidak ada modul UI yang mengimpor environment server.

### F0-03: database runtime dan migrasi (parsial)

- [x] Batasi pool runtime menjadi maksimal 5 koneksi.
- [x] Terapkan PostgreSQL `statement_timeout=15000` pada konfigurasi pool.
- [x] Wajibkan `DATABASE_URL_UNPOOLED` pada runner migrasi khusus dan konfigurasi Drizzle Kit.
- [x] Wajibkan `DB_DRIVER=neon` untuk mode production/preview; PostgreSQL `pg` tetap menjadi driver lokal dan test.
- [x] Hapus skrip migrasi pooled lama serta skrip inspeksi tabel/user yang tidak dipakai.
- [x] Pisahkan implementasi adapter pg dan Neon; modul runtime memuat adapter terpilih melalui dynamic import.
- [x] Sentralisasikan batas pool dan timeout agar kedua adapter memakai konfigurasi yang sama.
- [ ] Uji koneksi, transaksi, timeout, dan lifecycle pool pada PostgreSQL lokal serta adapter Neon.
- [ ] Jalankan migrasi dari database disposable kosong dan buktikan idempotensi setelah perubahan ini.

### F0-04: constraint dan pemeriksaan database (parsial)

- [x] Tambahkan check `0 <= tagihan.dibayar <= tagihan.nominal`.
- [x] Tambahkan check pembayaran bernilai positif.
- [x] Tambahkan indeks pelanggan wilayah/status, tagihan periode/status, pembayaran berdasarkan waktu catat, dan GIN trigram untuk pencarian nama.
- [x] Tegakkan append-only audit log melalui trigger yang menolak UPDATE dan DELETE.
- [x] Perluas `check-db` untuk membandingkan seluruh enum database dengan enum domain, memeriksa constraint/index/extension/trigger, dan mencoba operasi yang harus ditolak.
- [x] Tambahkan tabel `pembayaran_alokasi`, `kredit_ledger`, `setoran_pembayaran`, dan antrean rekonsiliasi data historis. Alokasi historis tidak ditebak karena versi sebelumnya tidak menyimpan split pembayaran.
- [x] Tambahkan status pembayaran aktif/dibatalkan dan metode e-wallet/lainnya sesuai PRD.
- [x] Tegakkan immutability pembayaran/alokasi, append-only kredit dan reversal, constraint deferred distribusi pembayaran, serta rekonsiliasi saldo tagihan terhadap snapshot saldo historis + alokasi - reversal.
- [x] Terapkan pemakaian kredit otomatis FIFO saat tagihan dibuat; alokasi kredit ditautkan ke pembayaran sumber agar pembatalan dapat membalik alokasi dengan aman.
- [x] Pembayaran tunai petugas otomatis masuk setoran harian WIB; setoran hanya dapat diserahkan setelah seluruh pembayaran harian disertakan.
- [x] Migrasikan pembacaan/penulisan setoran aktif ke `setoran_pembayaran`; relasi lama tetap dipertahankan untuk histori.
- [ ] Bangun workflow rekonsiliasi legacy yang disetujui Bendahara dan audit semua perubahan sebelum mengizinkan pembatalan pembayaran lama.
- [ ] Rekonsiliasi status tagihan: PRD 9.1 memakai `terbit`, sedangkan PRD 7.3 mencontohkan status `draft` dan domain saat ini memakai `belum_bayar`. Jangan mengganti enum sebelum kontradiksi PRD diselesaikan.
- [ ] Selaraskan role aplikasi dengan delapan role PRD dan matriks permission. Perubahan role tidak boleh ditebak karena memengaruhi akses data dan otorisasi.
- [x] Hapus seed legacy yang destruktif dan command `db:seed` agar tidak ada jalur yang dapat merusak database.
- [ ] Buat seed lokal non-destruktif setelah model domain dan invariant diselaraskan.
- [ ] Implementasikan pemakaian kredit otomatis FIFO pada generate tagihan dan pembatalan aman setelah kredit digunakan.
- [ ] Jalankan migrasi dua kali dan seluruh uji constraint pada PostgreSQL disposable; belum ada hasil eksekusi terverifikasi.

### F0-05: kontrak Vercel (parsial)

- [x] Tambahkan region `sin1` pada `vercel.json`.
- [x] Gunakan `pnpm install --frozen-lockfile`.
- [x] Perketat `check-vercel` agar memvalidasi framework, region, install command, urutan migrasi/build, security headers, cron path, schedule, CRON_SECRET, dan maxDuration.
- [ ] Implementasikan route cron PRD: generate-tagihan, tandai-tunggakan, proses-outbox, dan periksa-invariant. Handler 501 dan route non-PRD `send-reminders` telah dihapus agar tidak meninggalkan stub.
- [ ] Tambahkan schedule cron hanya setelah setiap job memiliki implementasi idempoten dan test integrasi.
- [ ] Selaraskan build command ke migrasi lalu build setelah baseline database aman dan jalur migrasi teruji. Build command belum diubah agar preview deployment tidak menjalankan migrasi database eksternal sebelum pemeriksaan schema selesai.
- [ ] Jalankan `pnpm check:vercel`; saat ini pemeriksaan diperkirakan gagal pada konfigurasi yang belum lengkap dan belum dieksekusi.

### F0-06: quality gates dan dokumentasi (parsial)

- [x] Tambahkan runbook setup Neon, deployment Vercel, pemulihan data, dan rotasi kunci. Runbook rotasi kunci menetapkan larangan mengganti kunci sampai dukungan keyring multi-versi dan backfill tersedia.
- [x] Sinkronkan README, `.env.example`, dan dokumentasi migrasi dengan jalur implementasi aktif.
- [x] Hapus layanan pgAdmin lokal yang tidak diperlukan dan memiliki kredensial default lemah.
- [x] Perketat pemindai konsistensi: hilangkan pengecualian halaman aplikasi yang menyembunyikan pemeriksaan placeholder dan hapus daftar pengecualian cron/seed yang sudah dihapus.
- [x] Tambahkan konfigurasi Dependabot untuk pembaruan dependency dan GitHub Actions mingguan.
- [ ] Jalankan quality gates dan verifikasi seluruh runbook pada lingkungan dengan pnpm dan Docker.
- [ ] Lengkapi backup logis offsite mingguan dan uji restore untuk memenuhi NFR-07.
