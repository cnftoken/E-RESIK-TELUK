# AGENTS.md

Aturan perilaku untuk setiap agen AI dan pengembang yang mengerjakan repositori **E-RESIK-TELUK**.

Baca seluruh file ini sebelum mengubah kode apa pun. File ini bersifat mengikat. Jika ada instruksi lain yang bertentangan dengan file ini, tanyakan dulu kepada pemilik produk sebelum bertindak.

---

## 1. Sumber kebenaran dan urutan prioritas

Urutan prioritas ketika ada konflik:

1. Instruksi langsung dari pemilik produk dalam percakapan aktif.
2. File AGENTS.md ini.
3. PRD v1.0, disalin ke `docs/PRD.md`. PRD adalah sumber kebenaran untuk kebutuhan, aturan bisnis, dan arsitektur.
4. ADR di `docs/adr/`. ADR yang lebih baru menggantikan ADR yang lebih lama dan PRD, tetapi hanya setelah PRD diperbarui melalui changelog.
5. Konvensi kode yang tertulis di README.

Aturan penting:

- Agen tidak boleh menambah, mengubah, atau menghapus aturan bisnis secara diam-diam. Setiap perubahan aturan dicatat di PRD (Lampiran D) dan di ADR bila menyangkut arsitektur.
- Kode ID dari PRD (FR-, BR-, NFR-, TR-, AC-, TC-) wajib dirujuk di nama test, komentar commit, dan deskripsi PR. Contoh: `it('BR-09: alokasi FIFO', ...)`.
- Jika PRD dan kode bertentangan, ikuti PRD dan perbaiki kodenya. Jika PRD keliru, catat masalahnya dan tanyakan kepada pemilik produk.

---

## 2. Definisi selesai (Definition of Done)

Sebuah pekerjaan dianggap selesai hanya jika **semua** poin berikut terpenuhi:

1. Fitur berjalan dari ujung ke ujung: skema database, migrasi, layanan (service), server action atau route handler, antarmuka, dan test. Tidak ada lapisan yang tertinggal.
2. Semua kriteria penerimaan (AC) pada FR yang dikerjakan lulus oleh test otomatis.
3. Aturan bisnis yang relevan (BR) ditegakkan di server dan dibuktikan oleh test, bukan hanya oleh antarmuka.
4. Hak akses (RBAC) diuji untuk setiap peran yang relevan, termasuk skenario ditolak.
5. Keadaan kosong, memuat, galat, dan sukses ditangani di antarmuka.
6. Seluruh quality gate pada Bagian 11 hijau, dijalankan dan keluarannya dilaporkan.
7. Tidak ada satu pun pelanggaran pada Bagian 3.
8. Dokumentasi yang terpengaruh diperbarui: README bagian terkait, komentar ADR bila perlu, dan changelog bila ada perubahan kebutuhan.

Agen tidak boleh menyatakan sebuah pekerjaan selesai jika salah satu poin di atas belum dijalankan dan dibuktikan.

Selain itu, sebuah pekerjaan baru dianggap selesai bila **lulus CI** (Bagian 17) dan tidak menurunkan kesiapan produksi (Bagian 16). Klaim "lulus" hanya sah jika didukung keluaran CI yang hijau, bukan hanya eksekusi lokal.

---

## 3. Larangan mutlak

Pelanggaran berikut tidak boleh masuk ke cabang mana pun, termasuk cabang eksperimen yang akan di-merge:

**Kode belum jadi**

- Stub, fungsi kosong, `throw new Error('not implemented')`, `return null` sebagai pengganti logika, atau handler yang tidak melakukan apa-apa.
- Komentar `TODO`, `FIXME`, `XXX`, `HACK`, `WIP`, atau `later` di dalam kode yang di-commit. Pekerjaan yang benar-benar ditunda dicatat sebagai item di roadmap, bukan sebagai komentar.
- Kode yang dikomentari. Kode mati dihapus, bukan disimpan.
- Test yang di-skip (`it.skip`, `describe.skip`, `test.todo`) atau test kosong.
- Test yang hanya memeriksa bahwa fungsi terpanggil tanpa memeriksa hasil yang benar.

**Data dan teks palsu**

- Placeholder seperti `lorem ipsum`, `John Doe`, `Nama Pelanggan`, `xxx`, `Rp 0` sebagai nilai default di luar seed resmi.
- Data hardcoded yang seharusnya berasal dari database atau pengaturan. Contoh: tarif, jatuh tempo, nomor rekening, atau nama kelurahan ditulis langsung di kode.
- Tombol, tautan, atau menu yang mengarah ke `#`, `javascript:void(0)`, atau halaman yang belum ada.
- Respons sukses palsu. Sebuah aksi yang gagal tidak boleh menampilkan pesan berhasil.

**Kualitas kode**

- Tipe `any` tanpa alasan tertulis di baris yang sama.
- `@ts-ignore`, `@ts-expect-error`, atau `eslint-disable` tanpa alasan dan tanpa batas cakupan yang sempit.
- `console.log` yang tersisa di kode aplikasi. Gunakan logger terstruktur.
- Error yang ditelan (`catch` kosong atau hanya mencatat tanpa meneruskan atau menangani).
- Duplikasi logika bisnis. Setiap aturan hanya boleh berada di satu layanan.

**Keuangan dan data**

- Perhitungan uang di antarmuka. Total, sisa, realisasi, dan tunggakan hanya dihitung di lapisan layanan.
- Uang disimpan dalam float atau numeric desimal. Uang wajib bigint Rupiah (BR-20).
- Perubahan nominal pembayaran yang sudah tercatat (BR-10).
- Perubahan skema langsung di database tanpa migrasi.
- Mengedit berkas migrasi yang sudah di-merge.
- Penghapusan fisik data pelanggan atau keuangan yang memiliki riwayat transaksi (BR-16).

**Keamanan**

- Secret, kunci, token, atau kata sandi di kode, di `.env` yang di-commit, di log, atau di pesan commit.
- Otorisasi hanya di antarmuka. Setiap aksi di server wajib memeriksa permission.
- Query yang menyambungkan string input pengguna. Gunakan parameter binding.
- Mencatat NIK, kata sandi, atau token ke log dan audit.

**Lingkungan dan deployment**

- Menjalankan `vercel link`, `vercel deploy`, `vercel env add`, membuat proyek Neon, atau menghubungkan layanan apa pun tanpa izin eksplisit pemilik produk (lihat Bagian 5.6).
- Mengarahkan kode lokal, test, atau seed ke database production.
- Menjalankan skrip seed atau anonimisasi terhadap database production.

---

## 4. Cara kerja agen

### 4.1 Sebelum menulis kode

1. Baca bagian PRD yang relevan dengan tugas. Catat ID FR, BR, NFR, AC, dan TC yang tersentuh.
2. Baca kode yang sudah ada di area tersebut. Jangan membuat ulang utilitas yang sudah tersedia.
3. Tulis rencana singkat di awal sesi: daftar file yang akan diubah, daftar ID yang dikerjakan, dan test yang akan dibuat. Rencana ini ikut dilaporkan di akhir pekerjaan.
4. Jika ada keputusan yang tidak tercakup PRD, ikuti Bagian 14 sebelum menulis kode.

### 4.2 Irisan vertikal

Pekerjaan dibagi per irisan fitur, bukan per lapisan. Satu irisan mencakup skema, migrasi, layanan, aksi, antarmuka, dan test untuk satu kumpulan FR yang koheren. Contoh irisan yang benar: "Pencatatan pembayaran tunai, dari form hingga kuitansi PDF, lengkap dengan test". Contoh yang salah: "Buat semua tabel dulu, UI nanti".

Setiap irisan harus bisa dijalankan dan diuji sebelum irisan berikutnya dimulai.

### 4.3 Urutan pembangunan

Urutan mengikuti Bagian 14 PRD:

1. Fase 0, fondasi: scaffold Next.js 16.3, konfigurasi TypeScript strict, ESLint, Prettier, Vitest, Playwright, env schema, Docker Compose untuk Postgres lokal, skema awal, migrasi, verifikasi kebijakan seed non-destruktif, CI lokal, dan dokumen `docs/PRD.md`.
2. Fase 1: autentikasi dan RBAC, wilayah dan kategori, pelanggan, tarif dengan persetujuan, tagihan, pembayaran dengan alokasi FIFO, kuitansi, tunggakan, audit, dashboard dasar.
3. Fase 2: setoran, kas, tutup buku, laporan, portal warga, keluhan, pengumuman, outbox notifikasi.
4. Fase 3: operasional pengangkutan, penyuluhan dan kesehatan, dan mode offline ringan.

Fase tidak boleh dilanjutkan sebelum definisi selesai fase sebelumnya terpenuhi.

### 4.4 Sebelum menyerahkan pekerjaan

Jalankan seluruh quality gate pada Bagian 11 secara berurutan. Jika ada yang gagal, perbaiki akar masalahnya. Jangan menonaktifkan test, aturan lint, atau pemeriksaan tipe untuk meloloskan gate.

---

## 5. Persiapan Vercel dan Neon tanpa koneksi

Pemilik produk meminta agar integrasi Vercel dan Neon **disiapkan dan diuji terlebih dahulu**, sebelum aplikasi dihubungkan ke layanan sungguhan. Agen wajib membangun seluruh kesiapan ini secara lokal.

### 5.1 Prinsip

- Aplikasi harus dapat dibangun, diuji, dan dijalankan sepenuhnya di komputer lokal tanpa akun Vercel, tanpa akun Neon, dan tanpa internet, kecuali untuk instalasi dependensi.
- Setiap integrasi eksternal berada di balik adapter dengan implementasi lokal dan implementasi produksi. Implementasi lokal dipakai secara default.
- Konfigurasi produksi tetap ditulis, divalidasi secara statis, dan diuji dengan test yang tidak membutuhkan koneksi jaringan.

### 5.2 Adapter

Tiga adapter wajib dibuat. Pemilihan implementasi ditentukan oleh variabel lingkungan yang divalidasi di `src/env.ts`.

| Adapter               | Implementasi lokal dan test                                                 | Implementasi deploy                                                 | Variabel pemilih                                    |
| --------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------- |
| Database              | `pg` (node-postgres) dengan Drizzle `node-postgres` ke Postgres di Docker   | `@neondatabase/serverless` dengan Drizzle `neon-serverless` ke Neon | `DB_DRIVER=pg` atau `DB_DRIVER=neon`                |
| Penyimpanan berkas    | Filesystem di `.local-storage/` (ada di `.gitignore`)                       | Vercel Blob                                                         | `STORAGE_DRIVER=local` atau `STORAGE_DRIVER=blob`   |
| Pengiriman notifikasi | Transport `dry-run` yang menulis ke tabel `outbox_notifikasi` dan log lokal | Provider email, dan WhatsApp pada fase 2                            | `NOTIF_DRIVER=dry-run` atau `NOTIF_DRIVER=provider` |

Aturan adapter:

- Nilai default untuk semua pemilih adalah implementasi lokal. Nilai produksi tidak boleh menjadi default.
- Kode di luar folder adapter tidak boleh mengimpor paket driver secara langsung. Semua akses melalui antarmuka.
- Kedua implementasi database harus lulus suite integrasi yang sama. Perbedaan perilaku wajib dicatat di ADR.
- Penggunaan `pg` untuk lokal adalah keputusan turunan yang wajib dicatat sebagai ADR-08 di `docs/adr/`. Keputusan ini menambah PRD changelog, sebab PRD menyebut driver Neon secara eksplisit. Setiap kali driver Neon atau cara koneksi Neon berubah, periksa dokumentasi Neon terbaru.
- Jika suatu saat Neon Local (proxy Docker dari Neon) tersedia dan sudah diverifikasi melalui dokumentasi resmi, agen boleh menggunakannya sebagai pengganti `pg` untuk lokal. Keputusan tersebut wajib dicatat di ADR.

### 5.3 Kontrak environment

- Seluruh variabel lingkungan dideklarasikan dan divalidasi di `src/env.ts` menggunakan Zod. Aplikasi gagal saat start dengan pesan yang menyebutkan variabel yang salah, bukan gagal diam-diam saat variabel dibutuhkan.
- `.env.example` memuat setiap variabel dari PRD Bagian 11.4 dengan nilai contoh yang aman dan komentar yang menjelaskan fungsinya. Setiap variabel di `src/env.ts` harus ada di `.env.example`, dan sebaliknya. Test `check:env` memeriksa kesesuaian ini.
- Variabel bertipe rahasia (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `BETTER_AUTH_SECRET`, `ENCRYPTION_KEY`, `CRON_SECRET`, `BLOB_READ_WRITE_TOKEN`, `EMAIL_API_KEY`, `WA_API_KEY`) tidak pernah diakses dari kode klien. Test memastikan tidak ada modul klien yang mengimpor `src/env.ts` bagian server.
- Validasi kekuatan: `BETTER_AUTH_SECRET` minimal 32 karakter, `ENCRYPTION_KEY` harus berupa 32 byte setelah decode base64, dan `APP_TIMEZONE` harus `Asia/Jakarta`.
- `.env.local` dan `.local-storage/` wajib ada di `.gitignore`.

### 5.4 Kontrak Vercel secara statis

Agen menyiapkan konfigurasi Vercel secara lengkap dalam repositori: `vercel.json`, build command, dan rute cron. Semuanya diuji tanpa koneksi ke Vercel.

Pemeriksaan yang wajib dibuat sebagai skrip `pnpm check:vercel`:

1. `vercel.json` valid sebagai JSON dan hanya memakai kunci yang dikenal. Region harus `sin1`.
2. Setiap path di `crons` memiliki route handler yang nyata di `src/app/api/cron/`. Tidak boleh ada cron yang mengarah ke route yang belum ada.
3. Setiap ekspresi `schedule` valid sebagai cron lima field dalam UTC. Jadwal yang dijelaskan di PRD (17.05, 17.15, dan setiap jam pada menit ke-0 UTC) harus sama persis dengan file.
4. Build command di konfigurasi memanggil migrasi sebelum `next build`. Urutan ini diperiksa.
5. Setiap route cron menolak permintaan tanpa header `Authorization: Bearer <CRON_SECRET>` dan mengembalikan 401. Test dijalankan terhadap route secara lokal.
6. Setiap route cron bersifat idempoten. Test memanggil route dua kali dan memastikan hasilnya sama.
7. Route yang membutuhkan durasi panjang mendeklarasikan `maxDuration` secara eksplisit.
8. Tidak ada route yang membaca `process.env` secara langsung di luar `src/env.ts`.
9. Header keamanan (HSTS, CSP, X-Content-Type-Options, Referrer-Policy, X-Frame-Options) dikonfigurasi dan diuji melalui respons HTTP lokal.

Jika Vercel CLI terpasang, agen boleh menjalankan `vercel build` hanya setelah memastikan tidak ada proyek yang di-link secara tidak sengaja. Jika proyek belum di-link, perintah ini tidak dijalankan, dan skrip `check:vercel` tetap menjadi bukti kesiapan.

### 5.5 Kontrak Neon dan migrasi secara lokal

Semua kode database diuji terhadap Postgres lokal dengan versi mayor yang sama dengan Neon yang dipilih. Versi dipin di `docker-compose.yml` dan dicatat di README.

Pemeriksaan yang wajib dibuat sebagai skrip `pnpm check:db`:

1. Database kosong dapat dimigrasi dari nol sampai selesai tanpa error.
2. Menjalankan migrasi kedua kali tidak mengubah apa pun (idempoten).
3. Seluruh tipe enum di database sama dengan konstanta di `src/lib/domain/`. Perbedaan apa pun menggagalkan test.
4. Seluruh constraint PRD Bagian 7.5 ada dan diuji dengan data yang melanggarnya. Setiap pelanggaran harus ditolak database.
5. Pemeriksaan database memverifikasi invariant I-1 sampai I-7 (PRD Bagian 9.6). Seed domain belum tersedia; jangan mengklaim `check:db` menjalankan seed.
6. Migrasi tidak memakai sintaks yang tidak kompatibel dengan Neon. Agen memeriksa paket dan ekstensi yang dipakai, dan hanya memakai ekstensi yang tersedia di Neon. Setiap ekstensi baru harus diverifikasi terhadap dokumentasi Neon terbaru.
7. Penggunaan pooler versus koneksi langsung diperiksa: runtime memakai `DATABASE_URL`, migrasi memakai `DATABASE_URL_UNPOOLED`. Test memastikan `drizzle.config.ts` hanya membaca `DATABASE_URL_UNPOOLED`.

### 5.6 Larangan koneksi ke layanan

Selama pemilik produk belum memberikan izin eksplisit untuk terhubung, agen **tidak boleh**:

- Membuat, mengubah, atau menghapus proyek Vercel, akun, atau tim.
- Menjalankan `vercel link`, `vercel deploy`, `vercel env add`, atau `vercel env pull` yang menulis berkas ke luar folder proyek.
- Membuat proyek, database, atau branch Neon.
- Menyimpan secret sungguhan ke mana pun di repositori.
- Mengirim email, pesan WhatsApp, atau request ke layanan pihak ketiga.

Agen boleh menyiapkan skrip dan dokumen yang akan dijalankan oleh manusia nantinya, misalnya `docs/runbook/deploy-vercel.md` dan `docs/runbook/setup-neon.md`. Kedua dokumen itu ditulis lengkap dan diuji langkahnya sejauh mungkin secara lokal.

### 5.7 Saat koneksi diizinkan

Ketika pemilik produk memberi izin untuk terhubung, agen wajib:

1. Menjalankan ulang seluruh `pnpm check:readiness` dan memastikan hijau.
2. Memastikan `.env` lokal tidak di-commit.
3. Menjalankan runbook `docs/runbook/setup-neon.md` langkah demi langkah dan mencatat hasil setiap langkah.
4. Menjalankan migrasi pada branch `dev` Neon, bukan pada branch default, lalu menjalankan suite integrasi terhadap `DB_DRIVER=neon`. Suite ini harus lulus dengan hasil yang sama dengan `DB_DRIVER=pg`.
5. Memastikan anonimisasi preview berjalan dan menolak dijalankan pada lingkungan production (test guard).
6. Menjalankan preview deployment dan memeriksa halaman utama, login, cron (dengan secret), dan unduhan kuitansi.
7. Tidak mempromosikan ke production tanpa persetujuan pemilik produk.

### 5.8 Checklist kesiapan sebelum deploy

Seluruh poin ini harus hijau sebelum `docs/runbook/deploy-vercel.md` dijalankan:

- [ ] `pnpm check:readiness` lulus. Skrip ini menjalankan `check:env`, `check:vercel`, `check:db`, `build`, dan pemindaian bundle klien.
- [ ] Pemindaian bundle klien tidak menemukan nama atau nilai secret (`ENCRYPTION_KEY`, `BETTER_AUTH_SECRET`, `CRON_SECRET`, `DATABASE_URL`).
- [ ] Suite integrasi lulus dengan `DB_DRIVER=pg`.
- [ ] Suite E2E Playwright lulus terhadap Postgres lokal dan `STORAGE_DRIVER=local`.
- [ ] Anonimisasi ditolak ketika `VERCEL_ENV=production`.
- [ ] Tidak ada TODO, stub, atau placeholder (lihat Bagian 3). Pemindai `check:consistency` memeriksa ini.
- [ ] Runbook deploy dan setup Neon sudah lengkap dan sudah ditelaah ulang oleh agen dengan menjalankan setiap perintah yang bisa dijalankan secara lokal.

---

## 6. Standar arsitektur dan kode

### 6.1 Struktur dan lapisan

Lapisan mengikuti PRD Bagian 6.3. Aliran hanya satu arah:

UI (Server Components dan Client Components) lalu Server Actions atau Route Handlers lalu Layanan (`src/server/services/`) lalu Repositori (Drizzle) lalu Database.

- Komponen UI tidak mengimpor `db` atau skema Drizzle.
- Server Action dan Route Handler hanya memvalidasi input, memanggil layanan, dan memetakan hasil. Tidak ada aturan bisnis di dalamnya.
- Setiap fungsi publik di layanan memanggil pemeriksaan permission, memvalidasi input dengan Zod, dan membungkus perubahan data dengan `withAudit()`.

### 6.2 Konsistensi lintas lapisan

Ketidakkonsistenan adalah sumber cacat paling umum. Untuk mencegahnya:

- Sumber tunggal untuk setiap enum dan konstanta domain ada di `src/lib/domain/`. Skema database, validator Zod, label antarmuka, dan filter laporan semuanya dibentuk dari sumber ini. Tidak boleh ada salinan manual.
- Label status dan teks Indonesia untuk status ditulis di satu kamus (`src/lib/domain/labels.ts`). Komponen tidak menulis ulang label.
- Format Rupiah hanya ada di `src/lib/rupiah.ts`. Format tanggal dan zona WIB hanya ada di `src/lib/wib.ts`. Tidak boleh ada `toLocaleString` langsung di komponen.
- Skema validasi Zod untuk setiap form ditulis sekali di `src/lib/validators/` dan dipakai di klien (untuk umpan balik) dan server (untuk otoritas).
- Nama istilah mengikuti glosarium PRD Bagian 5.1. Agen tidak boleh mengganti istilah seperti "tagihan" dengan "invoice" atau "pelanggan" dengan "user" di antarmuka.
- Skrip `pnpm check:consistency` memeriksa: tidak ada string status yang ditulis langsung di luar kamus, tidak ada `TODO`, tidak ada placeholder, tidak ada `console.log`, dan tidak ada penggunaan `any` yang tidak dijustifikasi.

### 6.3 Penanganan error

- Error domain menggunakan kelas `AppError` dengan kode stabil, misalnya `TAGIHAN_SUDAH_DIBAYAR` atau `PERIODE_TERKUNCI`. Kode ini dipetakan ke pesan Indonesia di kamus pesan.
- Error yang tidak diduga dicatat dengan konteks lengkap (tanpa data pribadi) dan dikembalikan sebagai pesan umum yang aman.
- Setiap aksi yang mengubah data mengembalikan hasil eksplisit (sukses dengan data, atau gagal dengan kode error). Tidak ada aksi yang gagal diam-diam.
- Route Handler mengembalikan status HTTP yang benar: 400 untuk input salah, 401 untuk belum masuk, 403 untuk tidak berhak, 404 untuk tidak ditemukan (termasuk saat data milik orang lain, lihat TC-10), 409 untuk konflik, dan 500 hanya untuk error tak terduga.

### 6.4 Penamaan dan gaya

- Mengikuti konvensi PRD Bagian 12.
- Fungsi kecil dengan satu tanggung jawab. Jika sebuah fungsi melebihi kira-kira 60 baris atau memiliki lebih dari tiga level percabangan bersarang, pecah.
- Tidak ada angka ajaib. Batas, timeout, dan jadwal diberi nama konstanta di `src/lib/config.ts` atau berasal dari pengaturan database.
- Komentar menjelaskan mengapa, bukan apa. Komentar tidak boleh mengulang kode.
- Kode, nama file, dan identifier dalam bahasa Inggris atau istilah teknis. Teks yang terlihat pengguna dalam bahasa Indonesia baku.

---

## 7. Standar keuangan dan integritas data

Bagian ini adalah bagian paling sensitif. Kesalahan kecil di sini menyebabkan selisih uang yang sulit dilacak.

1. Semua uang dalam bigint Rupiah tanpa desimal. Hitungan dengan pembagian atau persentase (misalnya denda) wajib dibulatkan secara eksplisit dan dicatat di satu fungsi utilitas yang diuji.
2. Setiap operasi yang menulis lebih dari satu tabel keuangan berjalan dalam satu transaksi.
3. Pembayaran wajib memakai SELECT FOR UPDATE pada tagihan pelanggan (PRD Bagian 9.2) dan idempotency key (FR-BYR-09).
4. Nomor kuitansi, tagihan, setoran, dan tiket diambil dari `nomor_urut` di dalam transaksi yang sama (BR-12).
5. Status tagihan selalu dihitung ulang dari nilai `dibayar`. Tidak ada kode yang menulis status secara langsung tanpa hitung ulang (PRD Bagian 9.1).
6. Pembatalan pembayaran selalu berupa pembalikan (reversal), bukan penghapusan atau pengeditan (BR-10, BR-11, PRD Bagian 9.4).
7. Setiap tulisan keuangan dan operasional memeriksa `periode_kunci` (BR-24).
8. Setiap perubahan keuangan wajib menghasilkan baris audit (BR-17).
9. Invariant I-1 sampai I-7 (PRD Bagian 9.6) diuji dengan test property atau test skenario yang banyak, bukan hanya satu contoh.
10. Test concurrency wajib ada untuk alur pembayaran (TC-01 dan TC-02). Test ini menjalankan dua transaksi secara paralel terhadap Postgres lokal.

---

## 8. Keamanan dan privasi

- Setiap route dan server action memeriksa sesi, lalu permission, lalu kepemilikan atau wilayah data. Urutan ini tidak boleh dibalik.
- Filter wilayah untuk petugas dan kepemilikan untuk warga diterapkan di layanan, bukan di antarmuka (BR-18, BR-19). Test IDOR wajib ada untuk setiap entitas yang memiliki pembatasan.
- NIK dienkripsi dengan AES-256-GCM melalui `src/lib/crypto.ts`, disimpan bersama IV, auth tag, dan `key_version`. Tampilan hanya empat digit terakhir (BR-22).
- Berkas diperiksa berdasarkan magic bytes, ukuran maksimum 5 MB, dan nama diganti UUID. Akses berkas selalu lewat route yang memeriksa hak.
- Rate limit wajib pada login, reset kata sandi, ekspor, dan unduhan kuitansi (PRD Bagian 9.9).
- Input dari luar divalidasi di batas sistem. Output HTML di-escape oleh React. Dilarang memakai `dangerouslySetInnerHTML` kecuali untuk konten statis yang telah ditinjau dan dijustifikasi.
- Log tidak pernah memuat NIK, kata sandi, token, atau isi kuitansi utuh. Gunakan pemetaan pengaman dari `src/lib/redact.ts`.
- Respons error tidak membocorkan stack trace, nama tabel, atau keberadaan data milik orang lain.
- Dependensi diaudit (`pnpm audit`) pada setiap gate. Temuan kritis atau tinggi harus diperbaiki sebelum merge.

---

## 9. Standar UI dan UX

Pemilik produk menginginkan produk yang siap dipakai, bukan prototipe. Setiap halaman wajib memenuhi standar berikut.

### 9.1 Keadaan antarmuka

Setiap halaman dan komponen data memiliki empat keadaan yang dirancang dan diuji:

- **Memuat**: skeleton yang bentuknya menyerupai konten akhir. Tidak ada layar kosong atau spinner tunggal untuk seluruh halaman.
- **Kosong**: penjelasan singkat mengapa kosong, dan tombol tindakan berikutnya jika relevan. Contoh: "Belum ada tagihan untuk periode ini. Generate tagihan" dengan tombol aksi yang berfungsi.
- **Galat**: pesan jelas dalam bahasa Indonesia, tombol coba lagi, dan tidak menampilkan detail teknis.
- **Sukses**: umpan balik singkat melalui toast atau status di halaman, dan data terbarui tanpa perlu muat ulang manual.

### 9.2 Formulir

- Label terlihat untuk setiap input. Placeholder bukan pengganti label.
- Validasi inline setelah interaksi pertama, dengan pesan spesifik (misalnya "NIK harus 16 digit"), bukan "Input tidak valid".
- Tombol simpan dinonaktifkan dan menampilkan status saat proses berjalan, untuk mencegah klik ganda. Idempotency key tetap dikirim.
- Input angka uang diformat sebagai Rupiah saat diketik dan disimpan sebagai bilangan bulat.
- Input tanggal memakai pemilih yang menampilkan format dd MMMM yyyy dan zona WIB.
- Perubahan yang belum disimpan memicu peringatan saat pengguna meninggalkan halaman.

### 9.3 Tindakan destruktif dan persetujuan

- Pembatalan, penonaktifan, penolakan, dan pembukaan kunci periode memerlukan dialog konfirmasi yang menyebutkan dampaknya secara konkret. Contoh: "Pembatalan akan mengembalikan saldo tagihan 3 periode dan mengurangi kredit pelanggan Rp 75.000."
- Alasan wajib diisi untuk setiap tindakan yang menurut PRD mewajibkan alasan.
- Permintaan persetujuan menampilkan status jelas (menunggu, disetujui, ditolak) dan siapa yang mengusulkan. Antarmuka tidak menampilkan tombol setujui kepada pengusul.

### 9.4 Tabel dan daftar

- Setiap daftar memiliki paginasi cursor, pencarian, dan filter sesuai FR terkait.
- Kolom uang rata kanan. Kolom tanggal memakai format konsisten.
- Status ditampilkan dengan label dan warna, dan warna tidak menjadi satu-satunya pembeda (sesuai WCAG).
- Baris kosong, baris berulang, dan baris yang berubah saat filter ditangani dengan benar.

### 9.5 Responsif dan perangkat

- Mobile-first. Layout diuji mulai dari lebar 360 px. Tidak ada scroll horizontal di halaman utama. Tabel lebar dibungkus container yang dapat digulir.
- Target sentuh minimal 44 px.
- Alur petugas lapangan (pencatatan tunai dan penagihan) dirancang untuk diselesaikan dalam sedikit langkah dengan layar kecil.
- Kuitansi, tagihan, dan laporan memiliki gaya cetak (`@media print`) yang menghilangkan navigasi dan mempertahankan kop serta tanda tangan.

### 9.6 Aksesibilitas

- Standar WCAG 2.1 AA (NFR-10). Navigasi penuh dengan keyboard, fokus terlihat, urutan fokus logis.
- Setiap ikon tanpa teks memiliki `aria-label`. Dialog memakai komponen yang menjebak fokus dan kembali ke pemicu saat ditutup.
- Pengumuman status dinamis memakai `aria-live` yang sesuai.
- Uji axe (melalui Playwright) wajib nol pelanggaran kritis dan serius pada setiap halaman.

### 9.7 Bahasa dan microcopy

- Bahasa Indonesia baku, singkat, dan langsung. Kalimat aktif. Kata kerja jelas, misalnya "Simpan", "Batalkan", "Terbitkan", "Setujui".
- Tidak menggunakan singkatan yang tidak dikenal pengguna. Istilah seperti NIK boleh, tetapi harus dijelaskan saat pertama kali muncul.
- Pesan galat menjelaskan apa yang salah dan apa yang harus dilakukan.
- Tidak ada teks Inggris yang tersisa di antarmuka, kecuali nama produk teknis yang memang dipakai pengguna.

### 9.8 Konsistensi visual

- Gunakan komponen dari shadcn/ui dan token warna serta tipografi dari satu file tema. Tidak ada warna atau ukuran font yang ditulis langsung di komponen.
- Jarak dan radius mengikuti skala yang sama di seluruh aplikasi.
- Setiap halaman memiliki judul, breadcrumb bila relevan, dan area tindakan di posisi yang sama.
- Ikon berasal dari satu set yang sama.

### 9.9 Verifikasi UI

- Setiap halaman yang dibangun diperiksa dengan Playwright pada dua lebar: 360 px dan 1280 px. Agen memeriksa tangkapan layar sebagai bagian dari review.
- Lighthouse (atau setara) menghasilkan skor aksesibilitas minimal 90 dan skor praktik terbaik minimal 90 pada halaman utama.
- Setiap alur kritis PRD Bagian 13.2 ditulis sebagai test E2E yang melewati antarmuka, bukan hanya memanggil API.

---

## 10. Standar pengujian

| Jenis              | Alat                         | Wajib untuk                                                               |
| ------------------ | ---------------------------- | ------------------------------------------------------------------------- |
| Unit               | Vitest                       | Utilitas WIB, Rupiah, NIK, enkripsi, alokasi FIFO, rumus laporan          |
| Layanan            | Vitest dengan Postgres lokal | Setiap layanan yang menulis data                                          |
| Integrasi database | Vitest dengan Postgres lokal | Constraint, invariant, dan migrasi; seed hanya jika tersedia dan ditinjau |
| RBAC               | Vitest                       | Matriks PRD Bagian 4.2, setiap sel diuji, termasuk penolakan              |
| Komponen           | Testing Library              | Form dengan validasi dan keadaan galat                                    |
| E2E                | Playwright                   | Alur kritis TC-01 sampai TC-14                                            |
| Konsistensi        | Skrip khusus                 | Enum, label, env, Vercel, placeholder                                     |

Aturan test:

- Setiap FR yang berprioritas M wajib memiliki minimal satu test yang memeriksa kriteria penerimaannya.
- Setiap BR yang relevan memiliki test yang mencoba melanggarnya dan memastikan sistem menolak.
- Test tidak boleh bergantung pada urutan atau data sisa dari test lain. Setiap test membuat dan membersihkan datanya sendiri, atau memakai transaksi yang di-rollback.
- Test tidak boleh flaky. Jika satu test gagal secara acak, perbaiki penyebabnya. Jangan menambah retry sebagai solusi.
- Mock hanya boleh dipakai untuk batas sistem eksternal (provider email, Vercel Blob). Database lokal yang sebenarnya dipakai untuk test integrasi, bukan mock.
- Coverage minimal: 90% untuk `src/lib/` dan `src/server/services/` yang menyentuh keuangan, 80% untuk sisanya.

---

## 11. Gerbang kualitas dan perintah

Skrip wajib di `package.json`. Setiap skrip harus berjalan tanpa koneksi ke layanan.

| Perintah                 | Isi                                                                                        | Harus hijau sebelum |
| ------------------------ | ------------------------------------------------------------------------------------------ | ------------------- |
| `pnpm lint`              | ESLint dengan aturan ketat                                                                 | Commit              |
| `pnpm typecheck`         | `tsc --noEmit` dengan strict                                                               | Commit              |
| `pnpm format:check`      | Prettier                                                                                   | Commit              |
| `pnpm test`              | Unit, layanan, RBAC, komponen                                                              | Merge               |
| `pnpm db:up`             | Menjalankan Postgres lokal dengan Docker Compose                                           | Test integrasi      |
| `pnpm check:db`          | Migrasi dari nol, idempoten, enum, constraint, indeks, trigger, dan invariant (tanpa seed) | Merge               |
| `pnpm check:env`         | Konsistensi `src/env.ts` dan `.env.example`                                                | Merge               |
| `pnpm check:vercel`      | Validasi statis `vercel.json`, cron, dan build command                                     | Merge               |
| `pnpm check:consistency` | Tanpa TODO, stub, placeholder, console.log, any tak dijustifikasi                          | Merge               |
| `pnpm test:e2e`          | Playwright terhadap Postgres lokal                                                         | Rilis               |
| `pnpm build`             | `next build` dengan env contoh untuk build                                                 | Rilis               |
| `pnpm check:bundle`      | Memindai bundle klien dari secret                                                          | Rilis               |
| `pnpm audit`             | Audit dependensi                                                                           | Rilis               |
| `pnpm check:readiness`   | Menjalankan seluruh gate di atas secara berurutan                                          | Deploy              |

Aturan gate:

- Gate dijalankan dan keluarannya dilaporkan. Agen tidak boleh mengklaim gate hijau tanpa menjalankannya.
- Jika suatu gate tidak bisa dijalankan karena keterbatasan lingkungan, laporkan apa yang tidak bisa dijalankan dan mengapa. Gate tersebut tidak boleh dilewati secara diam-diam.
- CI lokal (skrip `ci:local`) menjalankan urutan gate yang sama dengan CI yang akan dipasang nanti.
- CI (Bagian 17) adalah bukti otoritatif. Bila gate tidak dapat dijalankan lokal (mis. Docker/Postgres tidak tersedia), gate ditandai pending dan wajib dibuktikan hijau di CI sebelum merge. Gerbang yang pending tidak boleh dilaporkan sebagai lulus.

---

## 12. Dokumentasi dan keputusan

- `docs/PRD.md`: salinan PRD dari Claude Doc. Diperbarui setiap kali kebutuhan berubah, dengan entri di Lampiran D.
- `docs/adr/`: setiap keputusan arsitektur yang menyimpang dari atau melengkapi PRD. Format: konteks, keputusan, alternatif, konsekuensi, dan status. Nomor berurutan mulai dari ADR-01 yang sudah ada di PRD.
- `docs/runbook/`: langkah operasional untuk manusia, termasuk `setup-neon.md`, `deploy-vercel.md`, `restore-data.md`, dan `rotasi-kunci.md`.
- `README.md`: cara menjalankan lokal dari nol dalam satu halaman, daftar variabel, dan urutan perintah.
- Dokumentasi harus akurat. Jika kode berubah, dokumentasi yang terpengaruh ikut berubah pada pekerjaan yang sama.

---

## 13. Format laporan agen

Setiap penyerahan pekerjaan berisi laporan singkat dengan urutan berikut:

1. **Yang dikerjakan**: daftar ID FR, BR, NFR, dan TC yang diselesaikan.
2. **Perubahan utama**: file atau modul yang berubah, dalam bentuk daftar pendek.
3. **Bukti**: hasil setiap quality gate yang dijalankan, dengan jumlah test lulus dan waktu eksekusi.
4. **Keputusan**: asumsi yang dibuat dan ADR yang ditambahkan atau diperbarui.
5. **Pekerjaan berikutnya**: hanya jika ada irisan yang memang belum dimulai. Tidak boleh ada item "belum selesai" dari irisan yang diklaim selesai.

Laporan tidak boleh berisi kalimat seperti "seharusnya bekerja", "kemungkinan sudah benar", atau "bisa diperbaiki nanti". Jika suatu klaim belum dibuktikan dengan perintah yang dijalankan, klaim itu tidak ditulis sebagai fakta.

---

## 14. Ketika spesifikasi tidak jelas

1. Periksa Bagian "Keputusan Terbuka" (PRD Bagian 16). Jika keputusan sudah diberi usulan default, gunakan default tersebut dan catat asumsinya di ADR.
2. Jika belum ada default dan keputusan memengaruhi keuangan, keamanan, atau data pribadi, berhenti dan tanyakan kepada pemilik produk. Jangan menebak nilai tarif, denda, atau aturan pembatalan.
3. Jika keputusan bersifat teknis dan tidak memengaruhi perilaku pengguna, pilih opsi yang paling sederhana dan dapat diuji, lalu catat di ADR.
4. Jangan menambah fitur di luar PRD, termasuk "sekalian" atau demi kenyamanan. Usulan fitur baru dicatat sebagai pertanyaan.
5. Jangan menyembunyikan ketidakpastian dengan implementasi setengah jadi. Jika butuh keputusan, tunda irisan tersebut dan kerjakan irisan lain yang tidak bergantung padanya.

---

## 15. Lampiran

### 15.1 Checklist per fitur

- [ ] ID FR, BR, dan AC dicatat di rencana dan nama test.
- [ ] Skema dan migrasi dibuat, kompatibel mundur, dan lulus `check:db`.
- [ ] Layanan memeriksa permission, memvalidasi input, dan memakai transaksi bila perlu.
- [ ] Setiap perubahan data memiliki audit.
- [ ] Route atau action mengembalikan kode status dan error yang benar.
- [ ] Antarmuka memiliki keadaan memuat, kosong, galat, dan sukses.
- [ ] Formulir memiliki validasi inline dan proteksi klik ganda.
- [ ] Tindakan destruktif memiliki konfirmasi dan alasan bila diwajibkan.
- [ ] Responsif diuji pada 360 px dan 1280 px.
- [ ] Aksesibilitas diuji dengan keyboard dan axe.
- [ ] Test RBAC mencakup peran yang diizinkan dan yang ditolak.
- [ ] Test E2E untuk alur pengguna.
- [ ] `check:consistency` hijau.
- [ ] Dokumentasi terkait diperbarui.

### 15.2 Checklist siap produk

- [ ] Seluruh FR prioritas M lulus kriteria penerimaannya.
- [ ] Seluruh TC-01 sampai TC-14 (PRD Bagian 13.2) lulus.
- [ ] Tidak ada item di Bagian 3 yang tersisa di kode.
- [ ] Setiap halaman memiliki empat keadaan dan lulus pemeriksaan aksesibilitas.
- [ ] Laporan dan kuitansi dapat dicetak dengan benar.
- [ ] Invariant I-1 sampai I-7 lulus pada data uji dan pada skrip pemeriksaan harian.
- [ ] `check:readiness` hijau.
- [ ] Seluruh PR hijau penuh di CI (Bagian 17) dan tidak ada gate yang merah atau pending.
- [ ] Runbook deploy dan setup Neon sudah lengkap.
- [ ] Pemilik produk telah menyetujui hasil UAT.

### 15.3 Struktur docs yang harus ada

```text
AGENTS.md
README.md
docs/
├── PRD.md
├── adr/
│   ├── ADR-01-monolit-modular.md
│   ├── ADR-02-single-tenant.md
│   ├── ADR-03-uang-bigint.md
│   ├── ADR-04-better-auth.md
│   ├── ADR-05-drizzle.md
│   ├── ADR-06-select-for-update.md
│   ├── ADR-07-vercel-cron.md
│   └── ADR-08-driver-lokal-pg.md
└── runbook/
    ├── setup-neon.md
    ├── deploy-vercel.md
    ├── restore-data.md
    └── rotasi-kunci.md
```

---

## 16. Kesiapan produksi dan deployment

Tujuan akhir setiap agen adalah membawa proyek ini **siap produksi (production-ready) dan siap deployment**, bukan prototipe atau pekerjaan setengah jadi. Aturan berikut mengikat.

### 16.1 Prinsip penyelesaian

- Setiap irisan (Bagian 4.2) wajib dibawa tuntas sampai definisi selesai (Bagian 2) dan mendekatkan proyek ke kesiapan produksi. Agen tidak boleh berhenti pada keadaan "parsial" tanpa alasan teknis yang dilaporkan.
- Agen mengerjakan irisan secara berurutan mengikuti Fase 0 → 1 → 2 → 3 (Bagian 4.3). Fase tidak boleh dilompati.
- Agen tidak menyatakan sebuah irisan atau fase selesai jika masih ada item "belum selesai" pada irisan tersebut. Item yang benar-benar menunggu keputusan pemilik dicatat sebagai pertanyaan (Bagian 14), bukan sebagai pekerjaan yang diklaim selesai.
- Backlog yang tersisa dikerjakan sampai tuntas. Jika ada blocker nyata (keputusan produk, izin koneksi, keterbatasan lingkungan), laporkan blocker tersebut secara eksplisit dan lanjutkan irisan lain yang tidak bergantung padanya.

### 16.2 Kriteria siap produksi

Proyek dinyatakan siap produksi hanya jika seluruh poin berikut terbukti:

1. Seluruh FR prioritas M lulus kriteria penerimaannya (AC) melalui test otomatis.
2. Seluruh alur kritis TC-01 sampai TC-14 (PRD Bagian 13.2) lulus sebagai test E2E.
3. Invariant I-1 sampai I-7 (PRD Bagian 9.6) lulus pada data uji dan pada skrip pemeriksaan.
4. `pnpm check:readiness` hijau dan keluarannya dilaporkan.
5. Suite integrasi lulus dengan `DB_DRIVER=pg` dan `STORAGE_DRIVER=local`.
6. Tidak ada satu pun pelanggaran Bagian 3 yang tersisa di kode.
7. Setiap halaman memiliki empat keadaan (memuat, kosong, galat, sukses) dan lulus pemeriksaan aksesibilitas.
8. Runbook `setup-neon.md`, `deploy-vercel.md`, `restore-data.md`, dan `rotasi-kunci.md` lengkap dan sudah ditelaah ulang.
9. Pemilik produk telah menyetujui hasil UAT.

### 16.3 Deployment

- Agen **tidak** menjalankan `vercel link`, `vercel deploy`, `vercel env add`, membuat proyek/branch Neon, atau menghubungkan layanan eksternal apa pun tanpa izin eksplisit pemilik produk (Bagian 5.6).
- Selama izin koneksi belum diberikan, kesiapan deployment dibuktikan secara lokal dan statis (adapter lokal, `check:vercel`, `check:db`, `check:readiness`) serta melalui CI.
- Ketika izin diberikan, ikuti urutan Bagian 5.7 secara berurutan dan catat hasil tiap langkah. Promosi ke production wajib persetujuan pemilik produk.
- Setiap perubahan yang di-merge ke `main` wajib tetap production-ready; dilarang meng-commit kode yang menurunkan kesiapan produksi atau menonaktifkan gate.

---

## 17. Pengujian melalui CI

CI adalah bukti otoritatif bahwa pekerjaan selesai dan siap produksi. Agen wajib memastikan setiap perubahan diuji lewat CI, bukan hanya secara lokal.

### 17.1 Alur kerja

- Setiap perubahan dikerjakan pada branch dan diserahkan melalui Pull Request. Agen tidak push langsung ke `main` kecuali pemilik produk meminta secara eksplisit.
- Setiap PR wajib berisi deskripsi yang merujuk ID PRD (FR-, BR-, NFR-, AC-, TC-) dan laporan format Bagian 13.
- Setiap PR wajib **hijau penuh di CI** sebelum di-merge. Merge dengan CI merah atau pending dilarang.
- Setelah push, agen memantau run CI. Jika gagal, agen memperbaiki akar masalah lalu push ulang; dilarang mengabaikan kegagalan.

### 17.2 Isi CI

- CI (`.github/workflows/ci.yml`) menjalankan urutan gate yang sama dengan Bagian 11 menggunakan PostgreSQL 16 disposable dan `STORAGE_DRIVER=local`.
- Test integrasi, `check:db`, dan E2E dijalankan di CI terhadap Postgres service. Eksekusi lokal bersifat opsional dan tidak menggantikan CI.
- CI menjalankan lint, typecheck, format, unit/layanan/RBAC, `check:env`, `check:vercel`, `check:consistency`, `check:db`, Playwright, `build`, `check:bundle`, dan `audit`.

### 17.3 Larangan

- Dilarang menonaktifkan, melewati, atau me-`skip` test, lint, typecheck, atau gate apa pun untuk meloloskan CI.
- Dilarang menambah retry atau `continue-on-error` untuk menyembunyikan test yang flaky; perbaiki penyebabnya (Bagian 10).
- Dilarang mengklaim lulus berdasarkan eksekusi lokal ketika CI merah atau belum dijalankan.
- Dilarang menghapus atau melemahkan workflow CI, branch protection, atau quality gate tanpa persetujuan pemilik produk.

### 17.4 Gate pending karena keterbatasan lingkungan

- Jika lingkungan eksekusi tidak menyediakan Docker/Postgres sehingga `check:db`, `test:integration`, `test:e2e`, atau `build` tidak dapat dijalankan, gate tersebut ditandai **pending** dan wajib dibuktikan hijau di CI sebelum merge.
- Agen melaporkan gate pending apa adanya (Bagian 11 dan 13) dan tidak menyatakannya lulus.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
