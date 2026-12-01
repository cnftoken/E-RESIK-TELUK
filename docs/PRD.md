# PRD: E-RESIK-TELUK

Dokumen ini adalah sumber kebenaran utama (single source of truth) untuk pengembangan web app. Seluruh keputusan produk, aturan bisnis, arsitektur teknis, dan mekanisme operasional yang tertulis di sini menjadi acuan. Jika ada perbedaan antara kode dan dokumen ini, dokumen ini yang berlaku sampai ada revisi resmi.

## 0. Kontrol Dokumen

| Atribut                 | Nilai                                                                 |
| ----------------------- | --------------------------------------------------------------------- |
| Nama produk             | E-RESIK-TELUK                                                         |
| Versi dokumen           | 1.0 (draf untuk persetujuan)                                          |
| Tanggal                 | 30 November 2026                                                      |
| Pemilik produk          | Ketua Pengurus Kelurahan Teluk                                        |
| Penanggung jawab teknis | Tim pengembang (ditetapkan saat kick-off)                             |
| Target rilis            | Rilis 1.0 (MVP operasional, dibagi menjadi fase pada Bagian 14)       |
| Platform                | Vercel (hosting), Neon Serverless Postgres melalui Vercel Marketplace |

Aturan pemeliharaan dokumen:

- Setiap perubahan kebutuhan dicatat di Lampiran D (Changelog) beserta alasan dan persetujuan pemilik produk.
- Kode ID (FR, BR, NFR, TR, AC) bersifat tetap. Kebutuhan yang dibatalkan ditandai “dihapus”, tidak dinomori ulang.
- Keputusan yang masih terbuka dicatat di Bagian 16 dan harus diselesaikan sebelum fase terkait dimulai.
- Kata “wajib” berarti kebutuhan mutlak. Kata “sebaiknya” berarti direkomendasikan dan boleh ditunda dengan persetujuan pemilik produk.

## 1. Ringkasan Eksekutif

E-RESIK-TELUK adalah aplikasi web terintegrasi untuk mengelola seluruh siklus retribusi sampah. Cakupannya meliputi pendataan warga dan pelanggan, penetapan tarif, penerbitan tagihan, pencatatan pembayaran, penagihan tunggakan oleh petugas, setoran kas, operasional pengangkutan, kegiatan penyuluhan, dan pelaporan. Aplikasi juga menyediakan portal mandiri bagi warga untuk melihat tagihan, riwayat pembayaran, kuitansi, jadwal pengangkutan, dan mengajukan keluhan.

Aplikasi dibangun dengan Next.js (App Router) dan TypeScript, di-deploy ke Vercel, serta menggunakan Neon Serverless Postgres yang dipasang melalui Vercel Marketplace. Pendekatan ini dipilih karena biaya awal rendah, deployment otomatis per branch, branching database untuk preview, dan operasional tanpa server khusus.

Tiga prinsip utama sistem:

1. Setiap rupiah tercatat dengan jejak audit.
2. Setiap pengguna hanya melihat dan mengubah data sesuai tugasnya.
3. Setiap aturan bisnis ditegakkan di sisi server, bukan hanya di antarmuka.

## 2. Latar Belakang, Tujuan, dan Metrik Keberhasilan

### 2.1 Masalah yang diselesaikan

Berdasarkan deskripsi sistem, pengelolaan saat ini masih bergantung pada pencatatan manual dan buku administrasi. Akibatnya tagihan sulit dipantau, tunggakan sulit ditindaklanjuti, setoran petugas rawan selisih, dan laporan kepada pengurus memakan waktu. Warga juga belum memiliki akses mandiri untuk mengecek tagihan dan riwayat pembayarannya.

### 2.2 Tujuan

- Digitalisasi administrasi: mengurangi pencatatan manual dan penggunaan buku administrasi.
- Transparansi keuangan: tagihan, pembayaran, pemasukan, dan tunggakan tercatat jelas dan dapat ditelusuri.
- Efisiensi penagihan: mempermudah petugas dalam penagihan dan pencatatan pembayaran.
- Pengawasan organisasi: pengurus dapat memantau kinerja, keuangan, dan operasional.
- Pelayanan warga: warga dapat mengetahui tagihan, riwayat pembayaran, dan informasi layanan.
- Pengelolaan operasional: jadwal, rute, petugas, dan aktivitas pengangkutan terdokumentasi.
- Pelaporan terintegrasi: laporan cepat, terstruktur, dan dapat dipertanggungjawabkan.

### 2.3 Metrik keberhasilan (KPI)

| KPI                          | Definisi                                                           | Target enam bulan setelah go-live                        |
| ---------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------- |
| Ketepatan penerbitan tagihan | Persentase tagihan periode berjalan yang terbit sebelum tanggal 1  | 98% atau lebih                                           |
| Waktu catat pembayaran tunai | Rata-rata waktu dari membuka formulir hingga kuitansi terbit       | 1 menit atau kurang                                      |
| Akurasi setoran              | Persentase selisih setoran yang tercatat dengan alasan             | 100%                                                     |
| Waktu tutup buku             | Durasi dari akhir periode hingga laporan final                     | 1 hari kerja atau kurang                                 |
| Tunggakan                    | Rasio total sisa tagihan jatuh tempo terhadap total tagihan terbit | Turun minimal 20% dari baseline yang ditetapkan pengurus |
| Adopsi portal warga          | Persentase pelanggan aktif yang login minimal sekali per bulan     | 30% atau lebih                                           |
| Ketersediaan                 | Uptime bulanan                                                     | 99,5% atau lebih                                         |
| Performa                     | p95 waktu muat dashboard                                           | 1,5 detik atau kurang                                    |

## 3. Ruang Lingkup

### 3.1 Dalam lingkup rilis 1.0

- Autentikasi dan manajemen akun pengurus serta warga.
- Manajemen wilayah, kategori pelanggan, dan data warga atau pelanggan.
- Manajemen tarif dengan proses persetujuan dan riwayat versi.
- Generate tagihan otomatis dan manual, serta distribusi tagihan.
- Pencatatan pembayaran tunai, transfer, QRIS, e-wallet, dan metode lainnya, lengkap dengan kuitansi PDF, alokasi ke beberapa tagihan, pembayaran sebagian, dan kredit pelanggan.
- Pembatalan pembayaran dengan persetujuan berjenjang.
- Monitoring tunggakan, penagihan, dan catatan tindak lanjut.
- Setoran petugas iuran dan verifikasi bendahara.
- Buku kas sederhana dan tutup buku bulanan.
- Dashboard, laporan, dan ekspor (PDF, XLSX, CSV).
- Modul operasional pengangkutan: jadwal, rute, kendaraan, realisasi, dan kendala.
- Modul penyuluhan dan kesehatan: kegiatan, peserta, dan dokumentasi.
- Portal warga, pengumuman, dan keluhan.
- Audit log dan pengaturan sistem.

### 3.2 Di luar lingkup rilis 1.0

- Pembayaran online terintegrasi gateway (misalnya Midtrans atau Xendit). Ditinjau pada fase 4.
- Pengiriman otomatis melalui WhatsApp atau SMS. Dijadwalkan pada fase 2 melalui penyedia pihak ketiga.
- Aplikasi native Android dan iOS. Web app responsif sudah mencakup perangkat seluler.
- Pemetaan GIS dan rute berbasis peta interaktif. Ditinjau pada fase 4.
- Multi-kelurahan (multi-tenant). Arsitektur tidak menghalangi, tetapi belum diaktifkan.
- Mode offline penuh untuk petugas lapangan. Ditinjau pada fase 3 (lihat risiko R-08).

## 4. Pengguna dan Hak Akses

### 4.1 Daftar peran

Sistem memiliki delapan peran sesuai struktur organisasi. Setiap akun memiliki tepat satu peran utama. Akun petugas iuran dapat dibatasi pada satu atau beberapa wilayah.

| Kode | Peran                          | Tanggung jawab utama                                                        |
| ---- | ------------------------------ | --------------------------------------------------------------------------- |
| PL   | Pelindung                      | Pengawasan, laporan, realisasi retribusi, dan evaluasi (akses baca)         |
| KT   | Ketua                          | Kepemimpinan, persetujuan kebijakan (tarif, koreksi besar, buka tutup buku) |
| SK   | Sekretaris                     | Administrasi, data pelanggan, wilayah, dokumen, dan pengumuman              |
| BD   | Bendahara                      | Keuangan, verifikasi setoran, kas, pembatalan pembayaran, dan tutup buku    |
| SI   | Seksi Iuran                    | Penagihan, pencatatan pembayaran tunai, tunggakan, dan setoran petugas      |
| SO   | Seksi Operasional              | Jadwal, rute, kendaraan, realisasi pengangkutan, dan kendala lapangan       |
| SP   | Seksi Penyuluhan dan Kesehatan | Kegiatan edukasi, peserta, dokumentasi, dan pengumuman edukasi              |
| WG   | Warga                          | Melihat tagihan, riwayat, dan layanan milik sendiri                         |

Petugas lapangan yang tidak mengoperasikan sistem tidak memerlukan akun. Pencatatan dilakukan oleh Seksi Iuran atau Seksi Operasional atas nama petugas tersebut.

### 4.2 Matriks hak akses

| Modul                    | PL  | KT             | SK                | BD             | SI            | SO              | SP           | WG                |
| ------------------------ | --- | -------------- | ----------------- | -------------- | ------------- | --------------- | ------------ | ----------------- |
| Dashboard                | L   | L              | L                 | L              | L (w)         | L (w)           | L (w)        | –                 |
| Wilayah dan kategori     | L   | L              | T                 | L              | L             | L               | L            | –                 |
| Warga dan pelanggan      | L   | L              | L, T              | L              | L (w)         | L (w)\*         | L\*          | Own               |
| Tarif                    | L   | S              | L                 | T (usul)       | L             | –               | –            | –                 |
| Tagihan                  | L   | L              | L, H              | L              | T (w)         | –               | –            | Own (L)           |
| Pembayaran               | L   | L              | L                 | T, H\*\*       | T (w)         | –               | –            | Own (L, kuitansi) |
| Tunggakan dan penagihan  | L   | L              | L                 | L              | T (w)         | –               | –            | Own (L)           |
| Setoran petugas          | L   | L              | –                 | S (verifikasi) | T (w)         | –               | –            | –                 |
| Buku kas dan tutup buku  | L   | L (buka kunci) | –                 | T              | –             | –               | –            | –                 |
| Operasional pengangkutan | L   | L              | L                 | L              | –             | T               | –            | L (wilayahnya)    |
| Penyuluhan dan kesehatan | L   | L              | L                 | –              | –             | –               | T            | L                 |
| Keluhan                  | L   | L              | T (proses)        | –              | T (w)         | T (kendala)     | –            | Own (T, L)        |
| Pengumuman               | L   | T              | T                 | –              | –             | –               | T (edukasi)  | L                 |
| Laporan                  | L   | L              | L (administratif) | L (keuangan)   | L (penagihan) | L (operasional) | L (kegiatan) | –                 |
| Pengguna dan akses       | –   | S              | T                 | –              | –             | –               | –            | –                 |
| Pengaturan sistem        | –   | T              | T (umum)          | T (keuangan)   | –             | –               | –            | –                 |
| Audit log                | L   | L              | –                 | L              | –             | –               | –            | –                 |

Keterangan:

- L = lihat, T = tambah atau ubah, H = hapus atau batalkan, S = setujui (maker-checker).
- (w) = dibatasi pada wilayah tugas. Own = hanya data milik sendiri. – = tidak ada akses.
- - = tanpa NIK dan tanpa data keuangan.
- \*\* = pembatalan memerlukan persetujuan sesuai BR-11.

Penegakan hak akses: seluruh pembatasan wajib ditegakkan di server melalui pemeriksaan permission dan filter wilayah. Menyembunyikan tombol di antarmuka bukan pengganti pemeriksaan server. Daftar kode permission ada di Lampiran B.

## 5. Glosarium dan Aturan Bisnis

### 5.1 Glosarium

| Istilah          | Definisi                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------- |
| Pelanggan        | Warga atau usaha yang dikenai retribusi sampah. Satu pelanggan terkait satu alamat utama. |
| Periode tagihan  | Bulan tagihan dalam format YYYY-MM.                                                       |
| Jatuh tempo      | Tanggal batas pembayaran sebuah tagihan.                                                  |
| Tunggakan        | Sisa tagihan yang sudah melewati jatuh tempo.                                             |
| Alokasi          | Pembagian nominal pembayaran ke satu atau beberapa tagihan.                               |
| Kredit pelanggan | Kelebihan pembayaran yang belum dialokasikan dan dapat dipakai untuk tagihan berikutnya.  |
| Kuitansi         | Bukti pembayaran resmi yang memiliki nomor urut.                                          |
| Setoran          | Penyerahan uang tunai hasil penagihan dari petugas kepada bendahara.                      |
| Maker-checker    | Prinsip ketika satu orang mengusulkan perubahan dan orang lain menyetujuinya.             |
| Tutup buku       | Penguncian data keuangan dan operasional satu periode agar tidak dapat diubah.            |
| Wilayah          | Pembagian area administratif, berupa RW, RT, atau blok.                                   |

### 5.2 Aturan bisnis

| ID    | Aturan                                                                                                                                                                                                                                                   |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-01 | Setiap pelanggan hanya memiliki satu tagihan iuran utama per periode. Pembuatan ganda ditolak oleh constraint database.                                                                                                                                  |
| BR-02 | Tarif berlaku per kategori dan per tanggal efektif. Tarif yang sudah dipakai untuk tagihan tidak boleh diubah. Perubahan dibuat sebagai versi baru dengan tanggal mulai berlaku. Setiap tagihan menyimpan nominal sebagai snapshot.                      |
| BR-03 | Tarif baru atau perubahan tarif wajib disetujui Ketua sebelum berlaku. Hanya tarif berstatus disetujui yang dipakai untuk generate tagihan.                                                                                                              |
| BR-04 | Penagihan bersifat bulanan. Periode berformat YYYY-MM dan seluruh perhitungan tanggal memakai zona waktu Asia/Jakarta (WIB).                                                                                                                             |
| BR-05 | Tanggal jatuh tempo default adalah tanggal 10 setiap bulan dan dapat diubah di pengaturan sistem.                                                                                                                                                        |
| BR-06 | Denda keterlambatan default nonaktif. Jika diaktifkan, denda dihitung per periode keterlambatan dengan batas maksimum sesuai pengaturan. Denda dicatat sebagai komponen terpisah dan tidak mengubah nominal pokok.                                       |
| BR-07 | Pelanggan berstatus nonaktif atau pindah tidak menerima tagihan baru sejak tanggal berhentinya. Tagihan yang sudah terbit tetap dapat ditagih.                                                                                                           |
| BR-08 | Pembayaran dapat berupa sebagian, untuk satu tagihan, atau untuk beberapa periode sekaligus. Kelebihan pembayaran menjadi kredit pelanggan.                                                                                                              |
| BR-09 | Alokasi default berurutan dari periode tertua (FIFO). Kredit pelanggan dipakai otomatis untuk tagihan tertua yang belum lunas.                                                                                                                           |
| BR-10 | Pembayaran yang sudah tercatat tidak boleh diubah nominalnya. Koreksi dilakukan dengan pembatalan (reversal) disertai alasan, lalu pencatatan baru.                                                                                                      |
| BR-11 | Pembatalan pembayaran memerlukan persetujuan Bendahara. Jika nominal pembayaran di atas ambang yang ditetapkan (default Rp 500.000), juga memerlukan persetujuan Ketua.                                                                                  |
| BR-12 | Nomor kuitansi berurutan per tahun dengan format KW-YYYY-NNNNNN. Nomor diambil dari tabel nomor urut dengan UPDATE di dalam transaksi pembayaran. Jika transaksi gagal, kenaikan nomor ikut dibatalkan sehingga tidak ada nomor yang terlewati.          |
| BR-13 | Setiap pembayaran tunai yang dicatat petugas masuk ke satu setoran. Setoran wajib diverifikasi Bendahara. Selisih antara total tercatat dan total disetor wajib dicatat beserta alasannya.                                                               |
| BR-14 | Tunggakan adalah sisa tagihan berstatus terbit atau sebagian yang tanggal jatuh temponya sudah lewat terhadap tanggal WIB hari ini. Umur tunggakan dikelompokkan menjadi 1 sampai 30 hari, 31 sampai 60 hari, 61 sampai 90 hari, dan lebih dari 90 hari. |
| BR-15 | Tagihan yang sudah menerima pembayaran tidak dapat dibatalkan. Tagihan draf atau tagihan terbit yang belum dibayar dapat dibatalkan oleh Sekretaris dengan alasan tertulis.                                                                              |
| BR-16 | Data pelanggan dihapus secara logis (soft delete). Pelanggan yang memiliki tagihan atau pembayaran tidak dapat dihapus, hanya dinonaktifkan. Data keuangan disimpan minimal 10 tahun atau sesuai ketentuan pemerintah daerah.                            |
| BR-17 | Setiap perubahan pada data master, tarif, tagihan, pembayaran, setoran, kas, dan pengaturan wajib tercatat di audit log dengan nilai sebelum dan sesudah perubahan.                                                                                      |
| BR-18 | Warga hanya dapat melihat data pelanggan yang tertaut ke akunnya. Warga tidak dapat melihat data pelanggan lain, termasuk tetangga di wilayah yang sama.                                                                                                 |
| BR-19 | Petugas iuran dan petugas operasional hanya dapat mengakses pelanggan dan data di wilayah tugasnya.                                                                                                                                                      |
| BR-20 | Nominal uang disimpan sebagai bilangan bulat Rupiah tanpa desimal. Tampilan menggunakan awalan Rp dan pemisah ribuan titik, misalnya Rp 75.000.                                                                                                          |
| BR-21 | Timestamp disimpan dalam UTC (timestamptz). Tanggal bisnis seperti jatuh tempo, tanggal bayar, dan periode dihitung dan ditampilkan dalam WIB.                                                                                                           |
| BR-22 | NIK disimpan terenkripsi di database. Di antarmuka hanya empat digit terakhir yang ditampilkan. NIK tidak dicantumkan di kuitansi atau ekspor laporan, kecuali laporan khusus yang disetujui Sekretaris.                                                 |
| BR-23 | Keluhan warga memiliki siklus status: baru, diproses, selesai, atau ditolak. Setiap perubahan status memunculkan notifikasi di portal warga.                                                                                                             |
| BR-24 | Tutup buku bulanan mengunci seluruh transaksi keuangan dan operasional pada periode tersebut. Pembukaan kunci hanya dapat dilakukan Ketua dengan alasan tertulis dan tercatat di audit log.                                                              |
| BR-25 | Pembatalan atau perubahan yang memerlukan persetujuan menggunakan antrean permintaan persetujuan. Pengusul tidak boleh menyetujui permintaannya sendiri.                                                                                                 |

## 6. Arsitektur Teknis

### 6.1 Tumpukan teknologi

| Lapisan            | Pilihan                                                              | Versi atau catatan                  | Alasan                                                                                                                                                        |
| ------------------ | -------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework          | Next.js (App Router)                                                 | 16.3 atau patch terbaru             | Satu codebase untuk UI, Server Actions, dan Route Handlers. Deployment native ke Vercel. Gunakan patch terbaru karena Next.js merilis security patch berkala. |
| Bahasa             | TypeScript                                                           | Mode strict                         | Tipe aman dari database hingga UI                                                                                                                             |
| Runtime            | Node.js                                                              | 22 LTS (minimal 20.9)               | Sesuai persyaratan Next.js 16                                                                                                                                 |
| UI                 | Tailwind CSS dan shadcn/ui                                           | Tailwind v4                         | Komponen aksesibel dan konsisten                                                                                                                              |
| Form dan validasi  | React Hook Form dan Zod                                              | –                                   | Skema validasi yang sama dipakai di klien dan server                                                                                                          |
| Grafik             | Recharts                                                             | –                                   | Terintegrasi dengan komponen chart shadcn/ui                                                                                                                  |
| ORM                | Drizzle ORM dan drizzle-kit                                          | –                                   | Ringan untuk serverless dan migrasi SQL yang transparan                                                                                                       |
| Database           | Neon Serverless Postgres                                             | Dipasang melalui Vercel Marketplace | Branching database, scale-to-zero, point-in-time restore, dan integrasi native dengan Vercel                                                                  |
| Driver             | @neondatabase/serverless                                             | –                                   | Mendukung transaksi dan koneksi pooled dari fungsi serverless                                                                                                 |
| Autentikasi        | Better Auth                                                          | –                                   | Kontrol penuh atas sesi, peran, dan 2FA. Data pengguna disimpan di Neon.                                                                                      |
| Penyimpanan berkas | Vercel Blob                                                          | –                                   | Bukti transfer, foto dokumentasi, dan lampiran keluhan                                                                                                        |
| PDF                | @react-pdf/renderer                                                  | –                                   | Kuitansi dan laporan berbasis komponen React                                                                                                                  |
| Excel              | exceljs                                                              | –                                   | Ekspor XLSX dengan format angka dan tanggal                                                                                                                   |
| Penjadwalan        | Vercel Cron Jobs                                                     | –                                   | Job bulanan, harian, dan outbox tanpa server tambahan                                                                                                         |
| Notifikasi         | Tabel outbox di Neon, provider email, dan provider WhatsApp          | WhatsApp pada fase 2                | Pengiriman yang andal dan dapat diulang                                                                                                                       |
| Pengujian          | Vitest, Testing Library, Playwright                                  | –                                   | Unit, komponen, dan end-to-end                                                                                                                                |
| Observabilitas     | Vercel Logs, Vercel Analytics, Speed Insights, dan Sentry (opsional) | –                                   | Pemantauan error dan performa                                                                                                                                 |
| Manajer paket      | pnpm                                                                 | –                                   | Instalasi cepat dan deterministik                                                                                                                             |

### 6.2 Diagram arsitektur

```mermaid
flowchart LR
    U[Pengurus dan Warga di browser] --> V[Vercel: Next.js App Router]
    V --> A[Better Auth]
    V --> O[Drizzle ORM]
    O --> N[(Neon Postgres)]
    V --> B[(Vercel Blob)]
    C[Vercel Cron Jobs] --> V
    V --> E[Provider email dan WhatsApp]
```

### 6.3 Pola lapisan kode

Kode disusun dalam lima lapisan dengan aliran satu arah:

1. UI. Server Components membaca data, Client Components menangani interaksi.
2. Entri. Server Actions untuk mutasi dari UI. Route Handlers untuk unduhan berkas, endpoint cron, dan webhook.
3. Lapisan layanan (services). Seluruh aturan bisnis berada di sini. Setiap fungsi publik memanggil requirePermission(), memvalidasi input dengan Zod, lalu menjalankan operasi dalam transaksi jika mengubah data keuangan.
4. Lapisan data. Repositori berbasis Drizzle. Komponen UI tidak pernah menulis query langsung.
5. Audit. Setiap layanan yang mengubah data dibungkus dengan withAudit().

Aturan tambahan: perhitungan total keuangan hanya dilakukan di lapisan layanan. UI menampilkan nilai hasil perhitungan dan tidak menghitung ulang.

### 6.4 Keputusan arsitektur

| ID     | Keputusan                                    | Alternatif yang ditolak                | Alasan                                                                                                        |
| ------ | -------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| ADR-01 | Monolit modular di Next.js                   | Microservices                          | Tim kecil, beban pengguna sedang, dan biaya operasi rendah                                                    |
| ADR-02 | Single tenant untuk satu kelurahan           | Multi-tenant sejak awal                | Menambah kompleksitas isolasi data tanpa kebutuhan saat ini                                                   |
| ADR-03 | Uang disimpan sebagai integer Rupiah         | numeric atau float                     | Menghindari kesalahan pembulatan                                                                              |
| ADR-04 | Better Auth dengan data di Neon              | Auth0, Clerk, atau Neon Auth terkelola | Kontrol atas peran, sesi, dan 2FA dengan biaya rendah. Neon Auth tetap dapat dievaluasi ulang sebelum fase 4. |
| ADR-05 | Drizzle ORM                                  | Prisma                                 | Jejak kecil di serverless dan SQL yang eksplisit untuk operasi keuangan                                       |
| ADR-06 | SELECT FOR UPDATE untuk transaksi pembayaran | Optimistic locking saja                | Pembayaran bersamaan untuk pelanggan yang sama harus berjalan berurutan                                       |
| ADR-07 | Vercel Cron untuk penjadwalan                | Worker terpisah                        | Cukup untuk beban bulanan dan pengiriman outbox                                                               |

## 7. Model Data

### 7.1 Konvensi

- Nama tabel dan kolom memakai snake\_case dengan istilah bahasa Indonesia.
- Primary key berupa UUID (gen\_random\_uuid()). Kode yang dibaca manusia, seperti PLG- atau KW-, disimpan di kolom terpisah yang unik.
- Tabel transaksi memiliki created\_at. Tabel master memiliki updated\_at. Soft delete memakai deleted\_at.
- Uang disimpan sebagai bigint Rupiah (BR-20). Tanggal bisnis memakai date, dan timestamp memakai timestamptz (BR-21).
- Status yang tertutup memakai enum PostgreSQL.

### 7.2 Daftar tabel

| Tabel                   | Fungsi                                   | Kolom kunci                                                               |
| ----------------------- | ---------------------------------------- | ------------------------------------------------------------------------- |
| wilayah                 | Pembagian RW, RT, dan blok               | kode, nama, jenis, induk\_id                                              |
| kategori\_pelanggan     | Jenis pelanggan untuk tarif              | kode, nama, aktif                                                         |
| pelanggan               | Data warga dan usaha                     | kode, nama, nik\_terenkripsi, wilayah\_id, kategori\_id, status, user\_id |
| tarif                   | Versi tarif per kategori dan wilayah     | kategori\_id, nominal, berlaku\_mulai, berlaku\_sampai, status            |
| tagihan                 | Tagihan per pelanggan per periode        | nomor, periode, pokok, denda, diskon, dibayar, status, jatuh\_tempo       |
| tagihan\_item           | Rincian komponen tagihan                 | tagihan\_id, jenis, nominal                                               |
| pembayaran              | Transaksi pembayaran                     | nomor\_kuitansi, jumlah, metode, status, dicatat\_oleh                    |
| pembayaran\_alokasi     | Pembagian pembayaran ke tagihan          | pembayaran\_id, tagihan\_id, nominal                                      |
| kredit\_ledger          | Mutasi saldo kredit pelanggan            | pelanggan\_id, pembayaran\_id, mutasi                                     |
| setoran                 | Setoran petugas ke bendahara             | petugas\_id, tanggal, total\_tercatat, total\_disetor, selisih, status    |
| setoran\_pembayaran     | Hubungan setoran dengan pembayaran tunai | setoran\_id, pembayaran\_id (unik)                                        |
| penagihan\_log          | Riwayat tindak lanjut tunggakan          | pelanggan\_id, tagihan\_id, petugas\_id, jenis, hasil, janji\_bayar       |
| petugas\_wilayah        | Penugasan petugas iuran ke wilayah       | user\_id, wilayah\_id, aktif                                              |
| kas\_transaksi          | Buku kas masuk dan keluar                | tanggal, tipe, kategori, nominal, referensi\_tipe, referensi\_id          |
| periode\_kunci          | Status tutup buku per periode            | periode, ditutup\_oleh, ditutup\_at, dibuka\_oleh                         |
| rute                    | Rute pengangkutan                        | nama, deskripsi, wilayah\_cakupan                                         |
| kendaraan               | Armada pengangkutan                      | nomor\_polisi, jenis, kapasitas, status                                   |
| jadwal\_pengangkutan    | Jadwal per wilayah dan rute              | wilayah\_id, rute\_id, kendaraan\_id, hari, jam, frekuensi                |
| realisasi\_pengangkutan | Catatan pelaksanaan jadwal               | jadwal\_id, tanggal, status, petugas\_user\_id, foto                      |
| kendala\_operasional    | Kendala lapangan                         | wilayah\_id, realisasi\_id, deskripsi, status                             |
| kegiatan\_penyuluhan    | Program dan kegiatan edukasi             | judul, jenis, tanggal, lokasi, penanggung\_jawab, status                  |
| kegiatan\_peserta       | Peserta kegiatan                         | kegiatan\_id, pelanggan\_id, nama, kontak, hadir                          |
| keluhan                 | Pengajuan keluhan warga                  | nomor\_tiket, pelanggan\_id, kategori, status, ditangani\_oleh            |
| pengumuman              | Informasi untuk warga                    | judul, isi, target, publish\_at, arsip                                    |
| permintaan\_persetujuan | Antrean maker-checker                    | jenis, payload, diajukan\_oleh, status, diputuskan\_oleh                  |
| nomor\_urut             | Sequence nomor dokumen                   | kode, tahun, nilai                                                        |
| job\_run                | Catatan eksekusi cron                    | nama, periode, mulai, selesai, status, jumlah\_diproses                   |
| outbox\_notifikasi      | Antrean notifikasi                       | kanal, tujuan, isi, status, percobaan, dijadwalkan\_at                    |
| pengaturan              | Pasangan kunci dan nilai                 | kunci, nilai (jsonb)                                                      |
| audit\_log              | Jejak perubahan                          | aktor, aksi, entitas, entitas\_id, sebelum, sesudah                       |

Tabel autentikasi (user, session, account, verification, dan twoFactor) dikelola oleh Better Auth. Kolom user\_id di pelanggan merujuk ke tabel user tersebut melalui foreign key pada migrasi awal.

### 7.3 DDL inti

```sql
create type role_app as enum ('pelindung','ketua','sekretaris','bendahara','seksi_iuran','seksi_operasional','seksi_penyuluhan','warga');
create type status_pelanggan as enum ('aktif','nonaktif','pindah');
create type status_tagihan as enum ('draft','terbit','sebagian','lunas','dibatalkan');
create type metode_bayar as enum ('tunai','transfer','qris','ewallet','lainnya');
create type status_pembayaran as enum ('aktif','dibatalkan');
create type status_setoran as enum ('diajukan','diverifikasi','selisih');

create table pelanggan (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,
  nama text not null,
  nik_terenkripsi bytea,
  nik_empat_digit char(4),
  no_hp text,
  email text,
  alamat text not null,
  wilayah_id uuid not null references wilayah(id),
  kategori_id uuid not null references kategori_pelanggan(id),
  status status_pelanggan not null default 'aktif',
  tanggal_mulai date not null,
  tanggal_berhenti date,
  user_id text unique,
  catatan text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table tagihan (
  id uuid primary key default gen_random_uuid(),
  nomor text not null unique,
  pelanggan_id uuid not null references pelanggan(id),
  periode char(7) not null check (periode ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  tarif_id uuid references tarif(id),
  pokok bigint not null check (pokok >= 0),
  denda bigint not null default 0 check (denda >= 0),
  diskon bigint not null default 0 check (diskon >= 0),
  total bigint generated always as (pokok + denda - diskon) stored,
  dibayar bigint not null default 0 check (dibayar >= 0),
  sisa bigint generated always as (pokok + denda - diskon - dibayar) stored,
  tanggal_terbit date,
  jatuh_tempo date not null,
  status status_tagihan not null default 'draft',
  sumber text not null check (sumber in ('otomatis','manual','migrasi')),
  created_at timestamptz not null default now(),
  unique (pelanggan_id, periode),
  check (dibayar <= pokok + denda - diskon)
);

create table pembayaran (
  id uuid primary key default gen_random_uuid(),
  nomor_kuitansi text not null unique,
  idempotency_key text not null unique,
  pelanggan_id uuid not null references pelanggan(id),
  tanggal_bayar timestamptz not null,
  jumlah bigint not null check (jumlah > 0),
  metode metode_bayar not null,
  referensi text,
  bukti_berkas_id text,
  dicatat_oleh text not null,
  petugas_user_id text,
  status status_pembayaran not null default 'aktif',
  dibatalkan_oleh text,
  alasan_pembatalan text,
  catatan text,
  created_at timestamptz not null default now()
);

create table pembayaran_alokasi (
  id uuid primary key default gen_random_uuid(),
  pembayaran_id uuid not null references pembayaran(id),
  tagihan_id uuid not null references tagihan(id),
  nominal bigint not null check (nominal > 0)
);

create table nomor_urut (
  kode text not null,
  tahun int not null,
  nilai bigint not null default 0,
  primary key (kode, tahun)
);

create table audit_log (
  id bigint generated always as identity primary key,
  aktor text not null,
  aksi text not null,
  entitas text not null,
  entitas_id text not null,
  sebelum jsonb,
  sesudah jsonb,
  ip inet,
  user_agent text,
  created_at timestamptz not null default now()
);
```

Tabel tarif, setoran, dan kredit\_ledger mengikuti pola yang sama dengan kolom pada Bagian 7.2. Setiap tabel memakai nama kolom dan constraint yang konsisten dengan aturan bisnis pada Bagian 5.

### 7.4 Diagram relasi

```mermaid
erDiagram
    WILAYAH ||--o{ PELANGGAN : memuat
    KATEGORI_PELANGGAN ||--o{ PELANGGAN : termasuk
    KATEGORI_PELANGGAN ||--o{ TARIF : menentukan
    PELANGGAN ||--o{ TAGIHAN : menerima
    TAGIHAN ||--o{ PEMBAYARAN_ALOKASI : dilunasi
    PEMBAYARAN ||--o{ PEMBAYARAN_ALOKASI : dialokasikan
    PELANGGAN ||--o{ PEMBAYARAN : membayar
    PEMBAYARAN ||--o| SETORAN_PEMBAYARAN : masuk
    SETORAN ||--o{ SETORAN_PEMBAYARAN : berisi
    PELANGGAN ||--o{ KELUHAN : mengajukan
    RUTE ||--o{ JADWAL_PENGANGKUTAN : dipakai
    JADWAL_PENGANGKUTAN ||--o{ REALISASI_PENGANGKUTAN : dilaksanakan
```

### 7.5 Constraint dan indeks penting

- Unik (pelanggan\_id, periode) pada tagihan untuk menjamin BR-01.
- Unik pada setoran\_pembayaran (pembayaran\_id) untuk menjamin BR-13.
- Unik pada nomor\_kuitansi dan idempotency\_key pada pembayaran.
- Check dibayar lebih kecil atau sama dengan total tagihan. Kelebihan bayar selalu masuk ke kredit.
- Indeks: pelanggan (wilayah\_id, status); tagihan (periode, status); tagihan (pelanggan\_id); pembayaran (tanggal\_bayar); audit\_log (entitas, entitas\_id).
- Indeks GIN trigram pada pelanggan.nama dengan ekstensi pg\_trgm, yang tersedia di Neon, untuk pencarian nama.

### 7.6 Hak akses database

- Role aplikasi hanya memiliki SELECT, INSERT, UPDATE, dan DELETE pada tabel operasional. Role aplikasi tidak memiliki DELETE pada pembayaran, kas\_transaksi, dan audit\_log.
- Tabel audit\_log bersifat append-only. Role aplikasi tidak memiliki UPDATE dan DELETE pada tabel ini, dan trigger menolak perubahan jika ada.
- Role migrasi hanya dipakai di pipeline deploy, tidak dipakai runtime aplikasi.
- Pemisahan role ini membatasi dampak jika kredensial aplikasi bocor.

## 8. Kebutuhan Fungsional

Prioritas memakai skala M (Must, wajib pada rilis 1.0), S (Should, diharapkan), dan C (Could, opsional). Setiap kebutuhan memiliki kriteria penerimaan (AC) yang dapat diuji.

### 8.1 Autentikasi dan akun (FR-AUT)

| ID        | Kebutuhan                                                       | Prioritas | Kriteria penerimaan                                                                            |
| --------- | --------------------------------------------------------------- | --------- | ---------------------------------------------------------------------------------------------- |
| FR-AUT-01 | Pengguna masuk dengan email dan kata sandi                      | M         | Login berhasil mengarah ke dashboard sesuai peran. Kredensial salah menampilkan pesan generik. |
| FR-AUT-02 | Sekretaris membuat akun pengurus, menetapkan peran, dan wilayah | M         | Akun baru belum bisa masuk sebelum diaktifkan. Perubahan peran tercatat di audit log.          |
| FR-AUT-03 | Warga diaktifkan melalui undangan setelah pelanggan ditautkan   | M         | Tautan sekali pakai, kedaluwarsa 7 hari, dan hanya berlaku untuk satu pelanggan.               |
| FR-AUT-04 | Reset kata sandi melalui email                                  | M         | Tautan kedaluwarsa dalam 30 menit dan tidak bisa dipakai dua kali.                             |
| FR-AUT-05 | Akun dapat dinonaktifkan, dan sesi aktif langsung dicabut       | M         | Permintaan dengan sesi lama ditolak setelah penonaktifan.                                      |
| FR-AUT-06 | Pembatasan percobaan login                                      | M         | Lima kegagalan berturut-turut mengunci akun sementara selama 15 menit.                         |
| FR-AUT-07 | Verifikasi dua langkah (TOTP) untuk Ketua dan Bendahara         | S         | Kedua peran wajib mengaktifkan 2FA sebelum menyetujui transaksi. Kode cadangan tersedia.       |
| FR-AUT-08 | Riwayat login disimpan                                          | S         | Login berhasil dan gagal tercatat dengan waktu, IP, dan agen pengguna.                         |

### 8.2 Dashboard (FR-DSB)

| ID        | Kebutuhan                                                                                                          | Prioritas | Kriteria penerimaan                                                                 |
| --------- | ------------------------------------------------------------------------------------------------------------------ | --------- | ----------------------------------------------------------------------------------- |
| FR-DSB-01 | Kartu ringkasan: pelanggan aktif, tagihan periode berjalan, realisasi persen, total tunggakan, pembayaran hari ini | M         | Angka sama dengan laporan terkait untuk periode yang sama. Rumus ada di Bagian 9.7. |
| FR-DSB-02 | Grafik pendapatan 12 bulan terakhir                                                                                | M         | Batang per bulan. Tooltip menampilkan nominal dalam Rupiah.                         |
| FR-DSB-03 | Filter wilayah dan periode                                                                                         | M         | Perubahan filter memperbarui seluruh kartu dalam 2 detik.                           |
| FR-DSB-04 | Aktivitas terbaru: pembayaran, tagihan, keluhan, dan setoran                                                       | S         | Menampilkan 20 aktivitas terakhir sesuai hak akses.                                 |
| FR-DSB-05 | Daftar wilayah dengan tunggakan tertinggi                                                                          | S         | Diurutkan menurun berdasarkan total tunggakan.                                      |

Data dashboard dibatasi sesuai hak akses (BR-18, BR-19). Hasil di-cache 60 detik dan dilakukan revalidate setelah setiap transaksi.

### 8.3 Wilayah dan kategori (FR-WIL)

| ID        | Kebutuhan                                   | Prioritas | Kriteria penerimaan                                                                      |
| --------- | ------------------------------------------- | --------- | ---------------------------------------------------------------------------------------- |
| FR-WIL-01 | Kelola wilayah berhierarki RW, RT, dan blok | M         | Wilayah tidak dapat dihapus jika masih memiliki pelanggan aktif.                         |
| FR-WIL-02 | Kelola kategori pelanggan                   | M         | Kategori nonaktif tidak muncul di form pelanggan baru, tetapi tetap tampil di data lama. |

### 8.4 Warga dan pelanggan (FR-PEL)

| ID        | Kebutuhan                                                                    | Prioritas | Kriteria penerimaan                                                                                                                          |
| --------- | ---------------------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-PEL-01 | Tambah, ubah, dan lihat data pelanggan                                       | M         | Kode dibuat otomatis dengan format PLG-KODEWILAYAH-NNNNNN. NIK harus 16 digit dan disimpan terenkripsi (BR-22).                              |
| FR-PEL-02 | Cari pelanggan berdasarkan nama, kode, alamat, atau empat digit NIK terakhir | M         | Hasil muncul dalam 500 ms (p95) untuk 20.000 pelanggan. Paginasi cursor 25 baris.                                                            |
| FR-PEL-03 | Ubah status pelanggan dengan tanggal berhenti                                | M         | Status nonaktif menghentikan tagihan baru mulai periode berikutnya (BR-07). Riwayat status tersimpan.                                        |
| FR-PEL-04 | Deteksi duplikat berdasarkan NIK dan nomor HP                                | M         | NIK yang sama tidak dapat disimpan dua kali. Duplikat nomor HP memerlukan konfirmasi.                                                        |
| FR-PEL-05 | Impor pelanggan dari CSV memakai templat resmi                               | S         | Impor memvalidasi setiap baris dan menampilkan daftar error. Impor batal jika ada error, kecuali pengguna memilih melewati baris bermasalah. |
| FR-PEL-06 | Tautkan pelanggan dengan akun warga                                          | S         | Satu pelanggan hanya memiliki satu akun warga. Undangan dikirim sesuai FR-AUT-03.                                                            |
| FR-PEL-07 | Hapus logis pelanggan tanpa riwayat keuangan                                 | M         | Pelanggan yang memiliki tagihan atau pembayaran hanya dapat dinonaktifkan (BR-16).                                                           |
| FR-PEL-08 | Ekspor daftar pelanggan (CSV atau XLSX) tanpa NIK                            | S         | File tidak memuat NIK dan ekspor tercatat di audit log.                                                                                      |

### 8.5 Tarif (FR-TRF)

| ID        | Kebutuhan                                                                                      | Prioritas | Kriteria penerimaan                                                                          |
| --------- | ---------------------------------------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------- |
| FR-TRF-01 | Bendahara mengusulkan tarif baru per kategori dan opsional per wilayah, dengan tanggal berlaku | M         | Status awal menunggu persetujuan. Usulan belum memengaruhi tagihan.                          |
| FR-TRF-02 | Ketua menyetujui atau menolak usulan tarif                                                     | M         | Penolakan wajib disertai alasan. Pengusul mendapat notifikasi.                               |
| FR-TRF-03 | Riwayat tarif per kategori ditampilkan kronologis                                              | M         | Tarif yang sudah disetujui tidak dapat diubah. Perubahan selalu berupa versi baru (BR-02).   |
| FR-TRF-04 | Simulasi total tagihan periode berjalan jika tarif baru berlaku                                | C         | Simulasi tidak menulis data. Hasil menampilkan jumlah pelanggan terdampak dan selisih total. |
| FR-TRF-05 | Setiap tarif menyimpan dasar hukum dan lampiran SK jika tersedia                               | S         | Dasar hukum tampil di riwayat tarif.                                                         |

### 8.6 Tagihan (FR-TGH)

| ID        | Kebutuhan                                                          | Prioritas | Kriteria penerimaan                                                                                                |
| --------- | ------------------------------------------------------------------ | --------- | ------------------------------------------------------------------------------------------------------------------ |
| FR-TGH-01 | Generate tagihan otomatis setiap awal bulan untuk periode berjalan | M         | Job berjalan pukul 00.05 WIB tanggal 1. Hanya pelanggan aktif dengan tarif disetujui. Idempotent (Bagian 9.3).     |
| FR-TGH-02 | Generate manual per periode dan wilayah dengan pratinjau           | M         | Pratinjau menampilkan jumlah pelanggan dan total nominal sebelum disimpan. Klik ganda tidak membuat tagihan ganda. |
| FR-TGH-03 | Denda keterlambatan dihitung otomatis jika diaktifkan              | S         | Denda tercatat sebagai komponen terpisah. Pokok tidak berubah. Total denda tidak melebihi batas maksimum.          |
| FR-TGH-04 | Terbitkan tagihan dari draf                                        | M         | Tagihan terbit tidak dapat diubah nominalnya (BR-10).                                                              |
| FR-TGH-05 | Batalkan tagihan yang belum dibayar, dengan alasan                 | M         | Tagihan yang sudah memiliki pembayaran ditolak (BR-15).                                                            |
| FR-TGH-06 | Cetak tagihan (PDF) per pelanggan dan massal per wilayah           | M         | PDF memuat nomor tagihan, periode, rincian, jatuh tempo, dan informasi pembayaran dari pengaturan.                 |
| FR-TGH-07 | Tagihan tampil di portal warga setelah terbit                      | M         | Warga melihat tagihannya dalam 1 menit setelah terbit.                                                             |
| FR-TGH-08 | Kirim tagihan melalui WhatsApp atau email                          | C         | Status pengiriman tercatat (terkirim atau gagal). Kegagalan masuk antrean ulang. Dijadwalkan pada fase 2.          |

### 8.7 Pembayaran (FR-BYR)

| ID        | Kebutuhan                                                            | Prioritas | Kriteria penerimaan                                                                                                                    |
| --------- | -------------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| FR-BYR-01 | Catat pembayaran tunai, transfer, QRIS, e-wallet, atau lainnya       | M         | Form memilih pelanggan, metode, jumlah, dan tanggal. Referensi wajib untuk transfer dan e-wallet.                                      |
| FR-BYR-02 | Alokasi otomatis ke tagihan tertua (FIFO)                            | M         | Hasil alokasi tampil sebelum disimpan. Total alokasi sama dengan jumlah pembayaran ditambah kredit yang dipakai.                       |
| FR-BYR-03 | Pembayaran sebagian, beberapa periode sekaligus, dan kelebihan bayar | M         | Kelebihan menjadi kredit pelanggan (BR-08). Kredit dipakai otomatis pada tagihan berikutnya.                                           |
| FR-BYR-04 | Kuitansi PDF bernomor otomatis                                       | M         | Nomor KW-YYYY-NNNNNN unik dan berurutan (BR-12). Kuitansi memuat nama, alamat, periode, rincian, jumlah, metode, dan petugas penerima. |
| FR-BYR-05 | Cetak ulang kuitansi                                                 | M         | Nomor tetap sama. Setiap cetak ulang tercatat di audit log.                                                                            |
| FR-BYR-06 | Unggah bukti transfer                                                | S         | Berkas JPG, PNG, atau PDF dengan ukuran maksimum 5 MB. Berkas bersifat privat dan diakses melalui endpoint terproteksi.                |
| FR-BYR-07 | Pembatalan pembayaran dengan maker-checker (BR-11)                   | M         | Pembatalan membalik alokasi, saldo tagihan, dan kredit. Kuitansi asli berstatus dibatalkan. Pengusul tidak bisa menyetujui sendiri.    |
| FR-BYR-08 | Koreksi dilakukan dengan pembatalan lalu pencatatan baru             | M         | Nominal pembayaran aktif tidak dapat diedit (BR-10).                                                                                   |
| FR-BYR-09 | Cegah input ganda akibat klik berulang atau koneksi lambat           | M         | Setiap form membawa idempotency key. Submit kedua dengan kunci yang sama mengembalikan hasil pertama.                                  |
| FR-BYR-10 | Riwayat pembayaran per pelanggan                                     | M         | Menampilkan transaksi aktif dan dibatalkan beserta alasannya.                                                                          |
| FR-BYR-11 | Pembayaran tunai oleh petugas masuk ke setoran aktif (BR-13)         | M         | Pembayaran otomatis terhubung ke setoran pada tanggal yang sama. Setoran yang sudah diverifikasi tidak menerima pembayaran baru.       |

### 8.8 Tunggakan dan penagihan (FR-TNG)

| ID        | Kebutuhan                                                                                        | Prioritas | Kriteria penerimaan                                                             |
| --------- | ------------------------------------------------------------------------------------------------ | --------- | ------------------------------------------------------------------------------- |
| FR-TNG-01 | Daftar tunggakan dengan umur 1 sampai 30, 31 sampai 60, 61 sampai 90, dan lebih dari 90 hari     | M         | Dihitung dengan tanggal WIB (BR-14). Dapat difilter per wilayah dan petugas.    |
| FR-TNG-02 | Catat tindak lanjut: kunjungan, telepon, pesan, atau surat, lengkap dengan hasil dan janji bayar | M         | Setiap catatan menyimpan petugas dan waktu. Riwayat tampil di profil pelanggan. |
| FR-TNG-03 | Daftar tugas penagihan harian per petugas                                                        | S         | Pelanggan dengan janji bayar hari ini tampil paling atas.                       |
| FR-TNG-04 | Cetak surat peringatan tunggakan (PDF)                                                           | C         | Templat dapat diubah Sekretaris melalui pengaturan.                             |
| FR-TNG-05 | Persentase tunggakan per wilayah                                                                 | S         | Angka sama dengan laporan tunggakan (FR-LAP-02).                                |

### 8.9 Setoran dan petugas iuran (FR-STR)

| ID        | Kebutuhan                                                           | Prioritas | Kriteria penerimaan                                                                                       |
| --------- | ------------------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------- |
| FR-STR-01 | Penetapan wilayah tugas petugas iuran                               | M         | Petugas hanya melihat dan mencatat pelanggan di wilayah tugasnya (BR-19).                                 |
| FR-STR-02 | Petugas mengajukan setoran harian: total tercatat dan total disetor | M         | Total tercatat dihitung otomatis dari pembayaran tunai hari itu. Pengajuan terkunci setelah diverifikasi. |
| FR-STR-03 | Bendahara memverifikasi setoran                                     | M         | Jika total disetor berbeda, status menjadi selisih dan alasan wajib diisi (BR-13).                        |
| FR-STR-04 | Rekap setoran per petugas per periode                               | M         | Total sama dengan jumlah pembayaran tunai yang terhubung ke setoran.                                      |
| FR-STR-05 | Tanda terima setoran (PDF)                                          | C         | Memuat nomor setoran, nama petugas, nama bendahara, dan tanggal.                                          |

### 8.10 Kas dan tutup buku (FR-KAS)

| ID        | Kebutuhan                                                                    | Prioritas | Kriteria penerimaan                                                                              |
| --------- | ---------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------ |
| FR-KAS-01 | Kas masuk otomatis dari setoran terverifikasi, dan kas keluar dicatat manual | M         | Kas keluar wajib memiliki kategori. Bukti dapat dilampirkan.                                     |
| FR-KAS-02 | Saldo kas per tanggal dan per periode                                        | M         | Saldo awal periode sama dengan saldo akhir periode sebelumnya.                                   |
| FR-KAS-03 | Tutup buku bulanan oleh Bendahara                                            | M         | Checklist harus lengkap sebelum periode dikunci (Bagian 9.5).                                    |
| FR-KAS-04 | Buka kunci periode hanya oleh Ketua                                          | M         | Alasan wajib diisi. Tindakan tercatat di audit log (BR-24).                                      |
| FR-KAS-05 | Laporan keuangan bulanan dapat dicetak                                       | M         | Memuat kop kelurahan, nama dan jabatan penanda tangan, dan total yang sesuai laporan pendapatan. |

### 8.11 Operasional pengangkutan (FR-OPS)

| ID        | Kebutuhan                                                                       | Prioritas | Kriteria penerimaan                                                                                    |
| --------- | ------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------ |
| FR-OPS-01 | Kelola rute, kendaraan, dan petugas lapangan                                    | M         | Hanya kendaraan berstatus aktif yang dapat dijadwalkan.                                                |
| FR-OPS-02 | Buat jadwal pengangkutan per wilayah: hari, jam, frekuensi, rute, dan kendaraan | M         | Sistem menolak jadwal yang bentrok untuk kendaraan yang sama pada hari dan jam yang sama.              |
| FR-OPS-03 | Catat realisasi harian: selesai, sebagian, atau batal, beserta foto             | M         | Maksimum 5 foto per realisasi, masing-masing 5 MB. Realisasi batal wajib disertai alasan.              |
| FR-OPS-04 | Catat kendala operasional                                                       | M         | Kendala memiliki status buka, ditangani, dan selesai. Kendala terbuka tampil di dashboard operasional. |
| FR-OPS-05 | Laporan realisasi per wilayah dan bulan                                         | S         | Persentase realisasi = jadwal terlaksana dibagi jadwal terjadwal.                                      |
| FR-OPS-06 | Warga melihat jadwal pengangkutan di wilayahnya                                 | M         | Hanya jadwal untuk wilayah pelanggan yang tertaut (BR-18).                                             |

### 8.12 Penyuluhan dan kesehatan (FR-PKS)

| ID        | Kebutuhan                                                                                                                                | Prioritas | Kriteria penerimaan                                              |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------- | ---------------------------------------------------------------- |
| FR-PKS-01 | Buat kegiatan: judul, jenis (sosialisasi, edukasi, kerja bakti, pemeriksaan kesehatan lingkungan), tanggal, lokasi, dan penanggung jawab | M         | Status kegiatan: rencana, berlangsung, selesai, atau batal.      |
| FR-PKS-02 | Catat peserta dari daftar pelanggan atau peserta non-pelanggan                                                                           | M         | Peserta non-pelanggan hanya mencatat nama dan kontak, tanpa NIK. |
| FR-PKS-03 | Unggah dokumentasi kegiatan                                                                                                              | S         | Batas dan validasi sama dengan FR-OPS-03.                        |
| FR-PKS-04 | Laporan kegiatan: jumlah kegiatan, peserta, dan dokumentasi                                                                              | M         | Dapat dicetak sebagai PDF.                                       |
| FR-PKS-05 | Kegiatan yang ditandai publik tampil di portal warga                                                                                     | S         | Hanya kegiatan dengan tanda publik yang tampil.                  |

### 8.13 Portal warga (FR-PWG)

| ID        | Kebutuhan                                                             | Prioritas | Kriteria penerimaan                                                         |
| --------- | --------------------------------------------------------------------- | --------- | --------------------------------------------------------------------------- |
| FR-PWG-01 | Warga masuk dan melihat profil pelanggan serta tagihan aktif miliknya | M         | Hanya data pelanggan yang tertaut (BR-18).                                  |
| FR-PWG-02 | Riwayat tagihan dan pembayaran                                        | M         | Pembayaran dibatalkan tetap tampil dengan statusnya.                        |
| FR-PWG-03 | Unduh kuitansi PDF                                                    | M         | Hanya kuitansi milik pelanggan yang tertaut. Unduhan tercatat.              |
| FR-PWG-04 | Jadwal pengangkutan dan pengumuman                                    | M         | Pengumuman sesuai target: semua warga, wilayah, atau kategori.              |
| FR-PWG-05 | Perbarui nomor HP dan email                                           | S         | Warga tidak dapat mengubah NIK dan alamat. Perubahan tercatat di audit log. |
| FR-PWG-06 | Mobile-first dan berbahasa Indonesia sederhana                        | M         | Lulus uji kegunaan dengan 5 warga contoh sebelum go-live.                   |

### 8.14 Keluhan (FR-KLH)

| ID        | Kebutuhan                                                                       | Prioritas | Kriteria penerimaan                                                     |
| --------- | ------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------- |
| FR-KLH-01 | Warga mengajukan keluhan: kategori, judul, isi, dan foto opsional               | M         | Keluhan baru berstatus baru dan memiliki nomor tiket KLH-YYYY-NNNNNN.   |
| FR-KLH-02 | Pengurus memproses keluhan: ubah status, tugaskan ke seksi, dan catat tanggapan | M         | Mengikuti siklus status BR-23. Setiap perubahan memunculkan notifikasi. |
| FR-KLH-03 | Keluhan dapat dikaitkan dengan tagihan atau pembayaran                          | S         | Tautan ke data terkait dapat diklik oleh pengurus.                      |
| FR-KLH-04 | Warga melihat riwayat keluhannya                                                | M         | Hanya keluhan milik warga tersebut.                                     |

### 8.15 Pengumuman (FR-PGM)

| ID        | Kebutuhan                                                                              | Prioritas | Kriteria penerimaan                                               |
| --------- | -------------------------------------------------------------------------------------- | --------- | ----------------------------------------------------------------- |
| FR-PGM-01 | Buat pengumuman dengan target semua warga, wilayah, atau kategori, serta jadwal terbit | M         | Pengumuman terjadwal tampil tepat pada waktu WIB yang ditentukan. |
| FR-PGM-02 | Arsipkan pengumuman                                                                    | M         | Pengumuman arsip tidak tampil di portal, tetapi tetap tersimpan.  |

### 8.16 Laporan dan analitik (FR-LAP)

| ID        | Kebutuhan                                                              | Prioritas | Kriteria penerimaan                                                                              |
| --------- | ---------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------ |
| FR-LAP-01 | Laporan pendapatan per periode, wilayah, dan kategori                  | M         | Mengikuti rumus realisasi di Bagian 9.7.                                                         |
| FR-LAP-02 | Laporan tunggakan dengan umur dan wilayah                              | M         | Sesuai BR-14.                                                                                    |
| FR-LAP-03 | Laporan pembayaran harian dan bulanan per metode                       | M         | Total sama dengan pembayaran aktif pada rentang tanggal.                                         |
| FR-LAP-04 | Laporan pelanggan per wilayah, kategori, dan status                    | M         | Pelanggan dihapus logis tidak ikut dihitung.                                                     |
| FR-LAP-05 | Laporan setoran dan penagihan per petugas                              | M         | Sesuai data setoran dan tindak lanjut.                                                           |
| FR-LAP-06 | Laporan operasional dan kegiatan penyuluhan                            | M         | Sesuai data realisasi dan kegiatan.                                                              |
| FR-LAP-07 | Ekspor PDF, XLSX, dan CSV                                              | M         | Ekspor di atas 10.000 baris diproses sebagai job dan tautan unduhannya kedaluwarsa dalam 24 jam. |
| FR-LAP-08 | Laporan bulanan terjadwal dikirim melalui email ke Ketua dan Pelindung | C         | Email berisi tautan unduhan privat, bukan lampiran berkas.                                       |

### 8.17 Pengaturan, pengguna, dan audit (FR-SYS)

| ID        | Kebutuhan                                                                                                                            | Prioritas | Kriteria penerimaan                                                               |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------- | --------------------------------------------------------------------------------- |
| FR-SYS-01 | Pengaturan umum: nama kelurahan, alamat, kontak, jatuh tempo, denda, nomor rekening, ambang persetujuan, dan penanda tangan kuitansi | M         | Setiap perubahan tercatat dan hanya berlaku untuk tagihan yang dibuat setelahnya. |
| FR-SYS-02 | Audit log dapat dicari berdasarkan aktor, aksi, entitas, dan rentang tanggal                                                         | M         | Hanya dapat dibaca. Ekspor hanya untuk Ketua dan Bendahara.                       |
| FR-SYS-03 | Halaman status job cron                                                                                                              | S         | Menampilkan status, waktu mulai, durasi, dan jumlah data yang diproses.           |

## 9. Mekanisme Inti

Bagian ini menjelaskan cara sistem bekerja di balik layar. Bagian ini wajib dipatuhi karena menyangkut keuangan dan integritas data.

### 9.1 Status tagihan

Status tagihan tidak diubah secara manual. Status dihitung ulang dari nilai dibayar dalam transaksi yang sama dengan perubahan pembayaran.

- dibayar = 0 berarti status terbit.
- 0 < dibayar < total berarti status sebagian.
- dibayar sama dengan total berarti status lunas.
- Tunggakan bukan status, melainkan turunan dari status terbit atau sebagian yang sudah melewati jatuh tempo (BR-14).

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> terbit: terbitkan
    draft --> dibatalkan: batalkan
    terbit --> dibatalkan: batalkan jika belum dibayar
    terbit --> sebagian: pembayaran sebagian
    terbit --> lunas: pembayaran penuh
    sebagian --> lunas: pelunasan
    sebagian --> terbit: pembatalan semua pembayaran
    lunas --> sebagian: pembatalan sebagian pembayaran
    lunas --> terbit: pembatalan pembayaran penuh
```

### 9.2 Alur pencatatan pembayaran

Pencatatan pembayaran berjalan dalam satu transaksi database. Langkah-langkahnya sebagai berikut:

1. Validasi input dengan Zod: jumlah lebih besar dari nol, pelanggan aktif, metode valid, dan idempotency key ada.
2. Periksa idempotency key. Jika sudah pernah diproses, kembalikan hasil sebelumnya tanpa membuat data baru.
3. Buka transaksi.
4. Kunci tagihan terbuka milik pelanggan dengan SELECT FOR UPDATE, diurutkan dari periode tertua.
5. Periksa bahwa tanggal bayar tidak jatuh pada periode yang sudah dikunci (BR-24).
6. Alokasikan jumlah ke tagihan satu per satu. Nominal per tagihan adalah minimum antara sisa uang dan sisa tagihan.
7. Jika uang masih tersisa setelah semua tagihan terbuka terlunasi, catat sisanya sebagai kredit pelanggan.
8. Ambil nomor kuitansi dari nomor\_urut dengan UPDATE di dalam transaksi (BR-12).
9. Simpan pembayaran, alokasi, dan perubahan dibayar serta status tagihan.
10. Jika metode tunai dicatat oleh petugas, hubungkan pembayaran ke setoran aktif pada tanggal yang sama (BR-13).
11. Tulis audit log dalam transaksi yang sama.
12. Commit. Setelah commit berhasil, kuitansi dapat dibuat dan ditampilkan.

Contoh alokasi: tiga tagihan masing-masing Rp 75.000 (total Rp 225.000) dibayar sekaligus sebesar Rp 300.000. Ketiga tagihan lunas, dan kredit pelanggan bertambah Rp 75.000.

```ts
await db.transaction(async (tx) => {
  const terbuka = await tx
    .select()
    .from(tagihan)
    .where(
      and(eq(tagihan.pelangganId, pelangganId), inArray(tagihan.status, ['terbit', 'sebagian']))
    )
    .orderBy(asc(tagihan.periode))
    .for('update');

  let sisaUang = jumlah;
  for (const t of terbuka) {
    if (sisaUang === 0) break;
    const kurang = t.total - t.dibayar;
    const alokasi = Math.min(sisaUang, kurang);
    // simpan pembayaran_alokasi, update dibayar, hitung ulang status
    sisaUang -= alokasi;
  }
  if (sisaUang > 0) {
    // catat kredit_ledger dengan mutasi sebesar sisaUang
  }
});
```

### 9.3 Generate tagihan bulanan

- Vercel Cron memanggil endpoint setiap hari pukul 00.05 WIB. Endpoint hanya membuat tagihan jika tanggal WIB hari itu adalah tanggal 1. Pengurus juga dapat memicu generate manual untuk periode dan wilayah tertentu.
- Setiap eksekusi dicatat di job\_run dengan status mulai, selesai, atau gagal.
- Pembuatan tagihan dilakukan dengan satu statement set-based: INSERT INTO tagihan ... SELECT dari pelanggan aktif yang memiliki tarif disetujui, ditambah ON CONFLICT (pelanggan\_id, periode) DO NOTHING.
- Nomor tagihan diambil sebagai satu blok dari nomor\_urut sekaligus sebanyak jumlah baris, lalu dibagikan berurutan.
- Pelanggan tanpa tarif yang berlaku tidak dibuatkan tagihan, dan daftarnya dicatat di job\_run agar bisa ditindaklanjuti.
- Eksekusi ulang aman karena constraint unik. Hasil kedua eksekusi sama dengan hasil pertama.
- Pengaturan mode terbit menentukan apakah tagihan langsung terbit atau masuk draf untuk ditinjau. Default-nya langsung terbit (Pertanyaan Terbuka nomor 14).

### 9.4 Pembatalan pembayaran dengan maker-checker

1. Bendahara mengajukan pembatalan dengan alasan. Sistem membuat permintaan persetujuan berstatus menunggu.
2. Persetujuan dilakukan oleh Bendahara lain. Jika hanya ada satu Bendahara, persetujuan dilakukan oleh Ketua. Pengusul tidak boleh menyetujui permintaannya sendiri (BR-25).
3. Jika nominal lebih besar dari ambang (default Rp 500.000), Ketua tetap wajib menyetujui.
4. Setelah disetujui, sistem menjalankan pembalikan dalam satu transaksi: status pembayaran menjadi dibatalkan, alokasi dibalik sehingga dibayar tagihan berkurang, status tagihan dihitung ulang, dan kredit yang berasal dari pembayaran tersebut dibalik.
5. Jika kredit dari pembayaran itu sudah dipakai untuk tagihan lain, pembatalan ditolak sampai pemakaian kredit tersebut dibalik lebih dahulu.
6. Jika pembayaran sudah masuk ke setoran yang diverifikasi, pembatalan memerlukan persetujuan Ketua dan selisih setoran dicatat.
7. Kuitansi asli tetap tersimpan dengan status dibatalkan dan tanda DIBATALKAN pada PDF. Pembayaran pengganti memakai nomor kuitansi baru.

### 9.5 Tutup buku

- Setiap tulisan keuangan dan operasional memeriksa tanggal transaksinya terhadap periode\_kunci. Jika periode sudah dikunci, tulisan ditolak dengan pesan periode terkunci.
- Checklist sebelum tutup buku: seluruh setoran periode sudah diverifikasi, tidak ada permintaan persetujuan yang menunggu, tidak ada job cron yang gagal, dan rekonsiliasi invariant (Bagian 9.6) lolos.
- Pembukaan kunci hanya dilakukan Ketua dengan alasan tertulis. Periode kembali terbuka dan tindakan tercatat di audit log.

### 9.6 Invariant keuangan

Invariant berikut harus selalu benar. Job harian memeriksanya, dan setiap pelanggaran menghasilkan alert ke Bendahara serta Ketua.

| ID  | Invariant                                                                              | Cara pemeriksaan                                    |
| --- | -------------------------------------------------------------------------------------- | --------------------------------------------------- |
| I-1 | Untuk setiap pembayaran aktif: jumlah + kredit dipakai = total alokasi + kredit masuk  | Query agregat per pembayaran                        |
| I-2 | tagihan.dibayar sama dengan total alokasi dari pembayaran aktif                        | Query agregat per tagihan                           |
| I-3 | 0 lebih kecil atau sama dengan dibayar, dan dibayar lebih kecil atau sama dengan total | Check constraint dan query uji                      |
| I-4 | Saldo kredit pelanggan tidak negatif                                                   | Jumlah kredit\_ledger per pelanggan                 |
| I-5 | Nomor kuitansi unik dan tanpa lompatan dalam satu tahun                                | Bandingkan nilai nomor\_urut dengan jumlah kuitansi |
| I-6 | Setiap pembayaran tunai aktif berada tepat di satu setoran                             | Query dengan join setoran\_pembayaran               |
| I-7 | Total kas masuk harian sama dengan total setoran terverifikasi pada tanggal tersebut   | Query kas dan setoran per tanggal                   |

### 9.7 Rumus laporan kunci

- Realisasi retribusi periode P = total alokasi pembayaran aktif ke tagihan periode P dibagi total tagihan terbit periode P, dikali 100%.
- Tunggakan = jumlah sisa tagihan yang berstatus terbit atau sebagian dan jatuh temponya lebih kecil dari tanggal WIB hari ini.
- Pendapatan kas bulan M = jumlah pembayaran aktif yang tanggal bayarnya jatuh pada bulan M dalam WIB. Angka ini berbeda dari realisasi per periode dan harus diberi label yang jelas di laporan.
- Total setoran tercatat = jumlah pembayaran tunai aktif yang terhubung ke setoran tersebut.

View untuk daftar tunggakan:

```sql
create view v_tunggakan as
select t.id, t.pelanggan_id, t.periode,
       t.total - t.dibayar as sisa,
       t.jatuh_tempo,
       (now() at time zone 'Asia/Jakarta')::date - t.jatuh_tempo as hari_terlambat
from tagihan t
where t.status in ('terbit', 'sebagian')
  and t.jatuh_tempo < (now() at time zone 'Asia/Jakarta')::date;
```

### 9.8 Audit log

- Setiap layanan yang mengubah data dibungkus dengan withAudit(aksi, entitas, fungsi). Fungsi ini mengambil snapshot sebelum, menjalankan perubahan, mengambil snapshot sesudah, lalu menulis audit\_log dalam transaksi yang sama.
- Aktor diisi ID pengguna. Untuk job terjadwal, aktor berformat system:cron:NAMA\_JOB.
- Data sensitif seperti NIK dan kata sandi tidak pernah ditulis ke audit\_log dalam bentuk asli.
- Audit log bersifat append-only sesuai Bagian 7.6.

### 9.9 Keamanan data pribadi dan berkas

- NIK dienkripsi di sisi aplikasi dengan AES-256-GCM menggunakan kunci ENCRYPTION\_KEY (32 byte, base64). Setiap nilai menyimpan IV dan auth tag bersama ciphertext. Kolom key\_version disimpan agar kunci dapat dirotasi bertahap.
- Di antarmuka, NIK tampil dengan masking, dan hanya empat digit terakhir yang terlihat (BR-22).
- Berkas diperiksa berdasarkan tanda awal isi berkas (magic bytes), tidak hanya ekstensi. Ukuran maksimum 5 MB. Nama berkas diganti UUID.
- Berkas privat disajikan melalui route handler yang memeriksa hak akses sebelum mengirim isi berkas.
- Header keamanan: Strict-Transport-Security, X-Content-Type-Options nosniff, Content-Security-Policy, Referrer-Policy strict-origin-when-cross-origin, dan X-Frame-Options DENY.
- Server Actions memakai perlindungan CSRF bawaan Next.js. Route handler yang mengubah data wajib memeriksa origin dan sesi.
- Semua input divalidasi dengan Zod. Query memakai parameter binding melalui Drizzle, bukan penyambungan string.
- Rate limit diterapkan pada login, reset kata sandi, ekspor, dan unduhan kuitansi. Permintaan ekspor dibatasi satu permintaan baru per pengguna dalam setiap jendela 15 menit; pembatasan disimpan di database dan berlaku lintas instance aplikasi.

### 9.10 Notifikasi melalui outbox

- Setiap kejadian penting (tagihan terbit, pembayaran dicatat, perubahan status keluhan, keputusan tarif) menulis baris di outbox\_notifikasi dalam transaksi yang sama dengan perubahan datanya. Dengan cara ini notifikasi tidak hilang jika pengiriman gagal.
- Cron berjalan setiap jam pada menit ke-0 UTC dan memproses baris outbox yang sudah jatuh waktu untuk diproses. Jika gagal, percobaan dicatat dengan jeda 1, 5, 30, lalu 120 menit.
- Setelah 5 kali gagal, status menjadi gagal dan Sekretaris menerima pemberitahuan.
- Notifikasi di dalam aplikasi (portal dan dashboard) selalu dibuat dan tidak bergantung pada kanal eksternal.

### 9.11 Ekspor dan pemrosesan berat

- Ekspor sampai 10.000 baris dikembalikan langsung dari route handler dengan maxDuration yang sesuai paket Vercel.
- Ekspor lebih besar dijalankan sebagai job. Berkas disimpan di Vercel Blob, lalu pengguna menerima tautan unduhan privat yang kedaluwarsa dalam 24 jam.
- Unggahan berkas tidak melewati fungsi serverless. Klien mengambil token unggah sementara dari server, lalu mengunggah langsung ke Vercel Blob. Cara ini menghindari batas ukuran body request.

### 9.12 Pencarian dan paginasi

- Paginasi memakai cursor berdasarkan (created\_at, id), bukan OFFSET, agar tetap cepat dan stabil pada data besar.
- Pencarian nama memakai indeks GIN trigram dengan operator ILIKE.
- Hasil per halaman 25 baris. Ekspor langsung dibatasi 10.000 baris.

### 9.13 Nomor dokumen

Semua nomor dokumen diambil dari tabel nomor\_urut dalam transaksi yang sama dengan dokumennya. Format yang digunakan:

- Kuitansi: KW-YYYY-NNNNNN
- Tagihan: TGH-YYYYMM-NNNNNN
- Setoran: STR-YYYY-NNNNNN
- Tiket keluhan: KLH-YYYY-NNNNNN

### 9.14 Retensi dan anonimisasi

- Data keuangan (pembayaran, tagihan, setoran, kas, dan audit log) disimpan minimal 10 tahun, atau sesuai ketentuan pemerintah daerah (Pertanyaan Terbuka nomor 7).
- Data pelanggan nonaktif dapat dianonimkan setelah masa retensi yang disetujui. Baris keuangan tetap dipertahankan dengan identitas yang disamarkan.

## 10. Kebutuhan Non-Fungsional

| ID     | Kategori       | Kebutuhan                                     | Ukuran                                                                                                                                                                                      |
| ------ | -------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-01 | Performa       | Waktu respons halaman dashboard dan daftar    | TTFB p95 800 ms. LCP p75 2,5 detik pada jaringan 4G.                                                                                                                                        |
| NFR-02 | Performa       | Pencarian pelanggan                           | p95 500 ms pada 20.000 pelanggan.                                                                                                                                                           |
| NFR-03 | Performa       | Generate tagihan bulanan                      | 20.000 tagihan selesai dalam 60 detik.                                                                                                                                                      |
| NFR-04 | Performa       | Simpan pembayaran termasuk pembuatan kuitansi | p95 1 detik.                                                                                                                                                                                |
| NFR-05 | Skalabilitas   | Kapasitas awal                                | 100 akun terdaftar, 30 pengguna bersamaan pada jam sibuk, 20.000 pelanggan, dan sekitar 300.000 tagihan per tahun.                                                                          |
| NFR-06 | Ketersediaan   | Uptime layanan utama                          | 99,5% per bulan di luar jadwal pemeliharaan.                                                                                                                                                |
| NFR-07 | Pemulihan      | Target pemulihan data                         | RPO maksimum 1 jam melalui point-in-time restore Neon. RTO maksimum 4 jam. Backup logis mingguan disimpan di luar Vercel dan Neon.                                                          |
| NFR-08 | Keamanan       | Target keamanan aplikasi                      | OWASP ASVS level 2. HTTPS saja. Tidak ada secret di kode sumber.                                                                                                                            |
| NFR-09 | Privasi        | Pelindungan data pribadi                      | Mengacu pada UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi. Minimisasi data, hak akses dan koreksi bagi warga, kebijakan privasi di portal. Konsultasi hukum wajib sebelum go-live. |
| NFR-10 | Aksesibilitas  | Standar aksesibilitas                         | WCAG 2.1 level AA. Target sentuh minimal 44 px. Teks form minimal 16 px.                                                                                                                    |
| NFR-11 | Responsif      | Layar                                         | Mobile-first, mulai dari lebar 360 px.                                                                                                                                                      |
| NFR-12 | Browser        | Dukungan browser                              | Dua versi terakhir Chrome, Edge, Firefox, dan Safari. Chrome Android dan Safari iOS versi 16 ke atas.                                                                                       |
| NFR-13 | Lokalisasi     | Bahasa dan format                             | Bahasa Indonesia. Tanggal dd MMMM yyyy. Angka dengan awalan Rp. Zona waktu WIB.                                                                                                             |
| NFR-14 | Observabilitas | Log dan alert                                 | Log terstruktur. Pelacakan error. Alert jika job cron gagal atau tingkat error melebihi 2%.                                                                                                 |
| NFR-15 | Kualitas       | Pengujian                                     | Cakupan unit minimal 90% untuk layanan keuangan. Pipeline CI wajib hijau sebelum merge.                                                                                                     |
| NFR-16 | Biaya          | Anggaran infrastruktur                        | Pemakaian Vercel dan Neon dipantau bulanan. Alert anggaran diaktifkan sejak hari pertama.                                                                                                   |

## 11. Integrasi Vercel dan Neon

Bagian ini adalah panduan wajib untuk menjalankan aplikasi di Vercel dengan database Neon yang dipasang melalui Vercel Marketplace. Langkah-langkahnya harus dijalankan berurutan.

### 11.1 Prasyarat

- Akun Vercel berbentuk tim organisasi, bukan akun pribadi (Pertanyaan Terbuka nomor 11).
- Paket Vercel Pro direkomendasikan (Pertanyaan Terbuka nomor 12). Paket Pro mendukung cron per jam dan batas fungsi yang lebih longgar; pada paket Hobby gunakan scheduler eksternal. Sebelum memakai paket Hobby untuk layanan instansi, pastikan ketentuan penggunaannya sesuai.
- Repositori GitHub privat.
- Node.js 22 LTS di komputer pengembang, pnpm, dan Vercel CLI.

### 11.2 Memilih mode integrasi Neon

Integrasi Neon di Vercel Marketplace menawarkan dua mode. Integrasi ini juga menggantikan Vercel Postgres lama untuk pembuatan database baru, sehingga proyek baru tidak boleh memakai Vercel Postgres.

| Aspek               | Vercel-managed (direkomendasikan)                                              | Neon-managed                         |
| ------------------- | ------------------------------------------------------------------------------ | ------------------------------------ |
| Penagihan           | Masuk ke invoice Vercel                                                        | Langsung ke Neon                     |
| Pembuatan akun      | Otomatis melalui Create New Neon Account                                       | Akun Neon dibuat sendiri             |
| Variabel lingkungan | Disuntikkan otomatis ke proyek Vercel                                          | Diatur manual atau melalui integrasi |
| Manajemen anggota   | Melalui Members di Vercel. Peran di Neon memakai peran legacy Admin dan Member | Melalui Neon Console                 |
| Preview branching   | Dapat diaktifkan sebagai integrasi terpisah                                    | Tersedia                             |

Keputusan: gunakan Vercel-managed. Alasannya, penagihan terpusat, variabel koneksi terisi otomatis, dan anggota tim dikelola dari satu tempat. Dokumentasi integrasi ini berubah cukup sering, jadi detail fitur harus diverifikasi ulang saat setup.

### 11.3 Langkah setup

1. Buat repositori GitHub dan skeleton proyek dengan create-next-app. Pilih App Router, TypeScript, Tailwind CSS, dan ESLint. Gunakan Next.js 16.3 atau patch terbaru.
2. Buat proyek di Vercel dan hubungkan ke repositori GitHub. Di Project Settings, atur Node.js versi 22.x.
3. Buka Vercel Marketplace, pilih Neon, lalu klik Install.
4. Pada modal instalasi, pilih Create New Neon Account lalu Continue.
5. Pada bagian Configuration and Plan, pilih region Singapura (aws-ap-southeast-1), pilih plan, dan isi nama database, misalnya retribusi\_teluk.
6. Jangan aktifkan opsi Auth Neon terkelola, karena sistem memakai Better Auth (ADR-04).
7. Buka Settings lalu Environment Variables. Pastikan DATABASE\_URL dan, jika tersedia, DATABASE\_URL\_UNPOOLED terisi untuk Production, Preview, dan Development.
8. Aktifkan automated preview branching hanya setelah anonimisasi preview siap (Bagian 11.8).
9. Hubungkan Vercel Blob store ke proyek agar BLOB\_READ\_WRITE\_TOKEN otomatis tersedia.
10. Di komputer lokal, jalankan vercel link, lalu vercel env pull .env.local.
11. Susun SQL migration awal yang ditinjau di direktori migrations/, lalu jalankan pnpm db:migrate ke branch dev. Pembuatan migrasi mengikuti ADR-09 dan Bagian 11.6.
12. Tidak ada perintah seed data contoh sampai seed non-destruktif memenuhi invariant I-1 sampai I-7. Setelah migrasi, akun Ketua pertama dibuat terpisah melalui `pnpm db:bootstrap-admin` dengan kredensial sementara yang disediakan operator; perintah ini bukan seed data domain.
13. Push ke branch fitur. Vercel membuat preview deployment dan Neon membuat branch preview/NAMA-BRANCH.
14. Uji preview. Setelah disetujui, merge ke main. Deployment production menjalankan migrasi lebih dahulu, lalu build.

### 11.4 Variabel lingkungan

| Nama                     | Lingkungan             | Sumber                                        | Fungsi                                                                                      |
| ------------------------ | ---------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------- |
| DATABASE\_URL            | Semua                  | Neon integration, otomatis                    | Koneksi pooled untuk runtime aplikasi. Tipe Sensitive.                                      |
| DATABASE\_URL\_UNPOOLED  | Semua                  | Neon integration, otomatis bila tersedia      | Koneksi langsung untuk migrasi dan drizzle-kit. Tipe Sensitive.                             |
| BETTER\_AUTH\_SECRET     | Semua                  | Manual, dibuat dengan openssl rand -base64 32 | Penandatanganan sesi. Minimal 32 karakter dan berbeda di setiap lingkungan. Tipe Sensitive. |
| BETTER\_AUTH\_URL        | Per lingkungan         | Manual                                        | URL dasar aplikasi.                                                                         |
| NEXT\_PUBLIC\_APP\_URL   | Per lingkungan         | Manual                                        | URL yang dipakai di email dan tautan kuitansi.                                              |
| ENCRYPTION\_KEY          | Per lingkungan         | Manual, 32 byte dalam base64                  | Enkripsi NIK. Tipe Sensitive. Kunci preview harus berbeda dari production.                  |
| CRON\_SECRET             | Production dan Preview | Manual                                        | Verifikasi permintaan cron. Tipe Sensitive.                                                 |
| BLOB\_READ\_WRITE\_TOKEN | Semua                  | Otomatis saat Blob store dihubungkan          | Akses penyimpanan berkas.                                                                   |
| APP\_TIMEZONE            | Semua                  | Manual, nilai Asia/Jakarta                    | Zona waktu bisnis.                                                                          |
| EMAIL\_API\_KEY          | Production             | Manual                                        | Pengiriman email melalui provider.                                                          |
| WA\_API\_KEY             | Production, fase 2     | Manual                                        | Pengiriman WhatsApp melalui provider.                                                       |
| SENTRY\_DSN              | Opsional               | Manual                                        | Pelacakan error.                                                                            |

Aturan pengelolaan variabel:

- Jangan pernah commit file .env. Repositori hanya menyimpan .env.example yang berisi nama variabel tanpa nilai.
- Variabel bertipe Sensitive tidak dapat dibaca kembali dari dashboard Vercel, sehingga nilainya harus disimpan di password manager organisasi.
- Preview tidak boleh memakai ENCRYPTION\_KEY yang sama dengan production. Data NIK hasil salinan production tidak dapat didekripsi dengan kunci preview, sehingga anonimisasi wajib mengisi ulang nilai NIK (Bagian 11.8).

### 11.5 Koneksi database di kode

Aplikasi memakai driver @neondatabase/serverless dengan adapter Drizzle neon-serverless. Adapter ini mendukung transaksi multi-statement yang dibutuhkan alur pembayaran.

```ts
// src/server/db/index.ts
import { drizzle } from 'drizzle-orm/neon-serverless';
import { Pool } from '@neondatabase/serverless';
import * as schema from './schema';

const globalForDb = globalThis as unknown as { pool?: Pool };

const pool =
  globalForDb.pool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    options: '-c statement_timeout=15000',
  });

if (process.env.NODE_ENV !== 'production') globalForDb.pool = pool;

export const db = drizzle({ client: pool, schema });
```

Aturan koneksi:

- Runtime memakai DATABASE\_URL yang memiliki host pooler. Migrasi memakai DATABASE\_URL\_UNPOOLED.
- Pool dibuat sekali per instance dan dipakai ulang. Nilai max kecil (5) mencegah lonjakan koneksi saat banyak fungsi berjalan bersamaan.
- Statement timeout 15 detik melindungi database dari query yang berjalan terlalu lama.
- Node.js 22 menyediakan WebSocket secara global, sehingga driver berjalan tanpa konfigurasi tambahan. Jika runtime lain dipakai, konstruktor WebSocket harus diatur secara eksplisit.
- Jangan menyimpan koneksi transaksi di luar blok db.transaction.
- Tanggal disimpan dalam UTC. Semua konversi ke WIB dilakukan di lapisan utilitas (src/lib/wib.ts).

### 11.6 Migrasi skema

Direktori `migrations/` adalah satu-satunya sumber migrasi yang dapat diterapkan. Setiap perubahan schema wajib memperbarui deklarasi Drizzle di `src/db/schema/` dan menambahkan SQL migration yang ditinjau pada perubahan yang sama.

Perintah resmi:

- `pnpm db:migrate`: menjalankan `tsx scripts/migrate.ts`.
- Runner hanya menerima `DATABASE_URL_UNPOOLED`, memakai advisory lock, memverifikasi checksum SHA-256, menolak baseline pada schema aplikasi yang sudah ada tanpa histori, dan menerapkan setiap berkas dalam transaksi.
- `pnpm db:studio`: inspeksi schema melalui Drizzle Studio. Drizzle Kit tidak dipakai untuk menerapkan, menghasilkan, atau mendorong migrasi secara terpisah.

Perintah `db:generate`, `db:migrate:drizzle`, dan `db:push` tidak disediakan karena akan membentuk jalur migrasi kedua atau melewati pemeriksaan runner. Keputusan teknis ini dicatat pada ADR-09.

### 11.7 Strategi branch Neon dan lingkungan

| Lingkungan  | Git                         | Vercel      | Branch Neon                                | Isi data                                  | Catatan                                                     |
| ----------- | --------------------------- | ----------- | ------------------------------------------ | ----------------------------------------- | ----------------------------------------------------------- |
| Production  | main                        | Production  | Branch default (main)                      | Data asli                                 | Migrasi otomatis saat build. Akses database dibatasi.       |
| Preview     | Setiap branch fitur atau PR | Preview     | preview/NAMA-BRANCH, dibuat oleh integrasi | Salinan production yang sudah dianonimkan | Dihapus mengikuti pengaturan integrasi saat branch dihapus. |
| Development | Lokal                       | Development | Branch dev (dibuat manual)                 | Data seed                                 | Tidak pernah terhubung ke production.                       |

Setiap branch Neon yang dibuat dari production menyalin data production, termasuk data pribadi. Oleh karena itu, anonimisasi preview (Bagian 11.8) bukan opsional.

### 11.8 Anonimisasi preview (wajib)

Risiko: branch preview menyalin nama, alamat, nomor HP, email, dan NIK terenkripsi dari production.

Mitigasi yang wajib diterapkan:

1. Skrip db:anonymize dijalankan pada build preview setelah migrasi. Skrip mengganti nama, nomor HP, email, dan alamat dengan data sintetis. NIK diisi nilai sintetis yang dienkripsi dengan kunci preview.
2. Skrip menolak berjalan jika VERCEL\_ENV bukan preview. Skrip juga menolak jika DATABASE\_URL mengarah ke branch production.
3. Tabel audit\_log dan nomor kuitansi pada preview ikut disamarkan atau dikosongkan.
4. Preview tidak memiliki EMAIL\_API\_KEY dan WA\_API\_KEY. Outbox pada preview berjalan dalam mode dry-run, sehingga tidak ada pesan nyata yang terkirim.
5. Akun uji untuk preview dibuat khusus dan tidak memakai akun pejabat sungguhan.
6. Alternatif yang lebih aman adalah menonaktifkan salinan data dan memakai seed. Pilihan ini memperlambat demo dengan data realistis dan menjadi keputusan pemilik produk (Pertanyaan Terbuka nomor 13).

Karena salinan terjadi saat branch dibuat, ada jeda singkat sebelum anonimisasi selesai. Jeda ini dibatasi dengan menjalankan anonimisasi sebagai langkah pertama setelah migrasi, dan preview tidak dibagikan ke pihak luar sebelum anonimisasi selesai.

### 11.9 Konfigurasi Vercel

File vercel.json:

```json
{
  "framework": "nextjs",
  "regions": ["sin1"],
  "installCommand": "pnpm install --frozen-lockfile",
  "buildCommand": "pnpm db:migrate && pnpm db:bootstrap-admin && pnpm build"
}
```

Catatan penting:

- Jadwal cron memakai UTC. Pukul 17.05 UTC sama dengan 00.05 WIB.
- Region sin1 adalah Singapura, sejalan dengan region database Neon. Fungsi dan database di region yang sama mengurangi latensi setiap query.
- Vercel mengirim header Authorization dengan nilai CRON\_SECRET. Setiap route cron wajib menolak permintaan tanpa header yang benar.
- Paket Hobby hanya mendukung cron harian. Jadwal job yang lebih sering dijalankan melalui scheduler eksternal QStash; QStash harus mengirim header Authorization berisi CRON_SECRET dan belum dianggap aktif sebelum diuji.
- Pastikan jadwal dan nama path di atas sesuai dokumentasi Vercel saat setup, karena fitur ini dapat berubah.

### 11.10 Batasan platform yang memengaruhi desain

| Batasan                                 | Dampak                                         | Keputusan desain                                                                   |
| --------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------- |
| Durasi maksimum fungsi bergantung paket | Generate dan ekspor besar dapat melewati batas | Generate memakai SQL set-based. Ekspor besar dijalankan sebagai job (Bagian 9.11). |
| Ukuran body request sekitar 4,5 MB      | Unggah foto dan bukti tidak bisa lewat fungsi  | Unggahan langsung ke Vercel Blob memakai token sementara.                          |
| Cron harian pada paket Hobby            | Outbox tidak bisa berjalan setiap jam          | Paket Pro atau scheduler eksternal.                                                |
| Koneksi database per instance           | Lonjakan koneksi saat trafik tinggi            | Pool singleton dengan max 5 dan host pooler.                                       |
| Cold start                              | Respons pertama bisa lebih lambat              | Ukur p95, bukan rata-rata.                                                         |
| Ukuran bundle fungsi                    | Library PDF dapat memperbesar bundle           | Route PDF dipisahkan dan memakai Node.js runtime.                                  |

### 11.11 Deployment, rollback, dan pemantauan

- Alur kerja: branch fitur, PR, preview (migrasi dan anonimisasi), uji, merge ke main, lalu deployment production (migrasi, build, deploy).
- Rollback kode dilakukan melalui Instant Rollback Vercel ke deployment sebelumnya. Karena migrasi kompatibel mundur, rollback kode aman dilakukan tanpa menyentuh database.
- Rollback data dilakukan dengan point-in-time restore Neon ke branch baru. Data diverifikasi di branch tersebut sebelum dipindahkan kembali sesuai prosedur insiden.
- Pemantauan: Vercel Logs, Vercel Analytics, dan Speed Insights untuk aplikasi. Dashboard Neon untuk query lambat dan pemakaian compute.
- Alert anggaran dipasang di Vercel dan Neon. Pemakaian ditinjau setiap bulan.

### 11.12 Checklist go-live

1. Semua test kritis (Bagian 13.2) lulus pada preview.
2. Anonimisasi preview terbukti berjalan dan verifikasi data pribadi lolos.
3. Semua variabel production terisi. Tidak ada nilai uji di lingkungan production.
4. Cron berjalan sesuai jadwal pada lingkungan production selama dua siklus uji.
5. Backup logis pertama tersimpan di penyimpanan terpisah dan pernah diuji restore.
6. Migrasi data awal selesai dan rekonsiliasi total per wilayah disetujui Bendahara.
7. Kebijakan privasi dan pejabat pengendali data sudah ditetapkan (Pertanyaan Terbuka nomor 15).
8. Pelatihan pengurus dan petugas selesai, serta panduan singkat tersedia.
9. Alert anggaran dan alert error aktif.

## 12. Struktur Repositori dan Konvensi

```text
retribusi-teluk/
├── src/
│   ├── app/
│   │   ├── (auth)/login/
│   │   ├── (dashboard)/        dashboard, warga, wilayah, tarif, tagihan, pembayaran, tunggakan, setoran, kas, operasional, penyuluhan, keluhan, pengumuman, laporan, pengaturan, audit
│   │   ├── (warga)/portal/
│   │   └── api/
│   │       ├── auth/[...all]/
│   │       ├── cron/
│   │       └── berkas/
│   ├── components/
│   ├── server/
│   │   ├── auth/
│   │   ├── db/                 schema.ts, index.ts
│   │   ├── rbac/               permissions.ts, guard.ts
│   │   ├── services/           aturan bisnis per modul
│   │   ├── audit/              withAudit
│   │   └── jobs/               generate-tagihan, tunggakan, outbox
│   ├── lib/                wib.ts, rupiah.ts, crypto.ts, validators/
│   └── tests/
├── drizzle/                migrasi SQL
├── scripts/                anonymize.ts
├── e2e/                    skenario Playwright
├── drizzle.config.ts
├── vercel.json
├── .env.example
└── package.json
```

Konvensi:

- Nama file memakai kebab-case. Nama fungsi memakai camelCase. Nama komponen memakai PascalCase. Nama tabel dan kolom memakai snake\_case.
- Pesan commit memakai Conventional Commits, misalnya feat, fix, chore, atau db.
- Nama branch memakai awalan feat/ atau fix/ diikuti deskripsi singkat.
- Setiap PR wajib disetujui satu reviewer. Perubahan skema database, layanan keuangan, dan RBAC wajib disetujui dua reviewer, salah satunya dari pemilik domain bisnis (Bendahara untuk keuangan, Sekretaris untuk data pelanggan).
- Keputusan teknis yang mengubah Bagian 6 dicatat sebagai ADR baru di folder docs/adr.
- Dilarang keras: query database langsung dari komponen UI, perhitungan uang di sisi UI, penggunaan any tanpa alasan tertulis, dan mencatat data pribadi ke console.log.

## 13. Pengujian dan Quality Assurance

### 13.1 Strategi pengujian

| Level              | Alat                                                              | Cakupan                                                                             | Target                                           |
| ------------------ | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------ |
| Unit               | Vitest                                                            | Utilitas WIB, alokasi FIFO, rumus tunggakan, validasi NIK, pembulatan Rupiah        | 90% untuk lib dan layanan keuangan               |
| Integrasi database | Vitest dengan branch Neon khusus pengujian yang dibuat per run CI | Transaksi, constraint, dan invariant (Bagian 9.6)                                   | Semua invariant diuji                            |
| RBAC               | Vitest                                                            | Matriks hak akses (Bagian 4.2) diuji otomatis untuk setiap kombinasi peran dan aksi | 100% sel matriks                                 |
| Komponen           | Testing Library                                                   | Form pembayaran dan form tarif                                                      | Interaksi utama lulus                            |
| End-to-end         | Playwright                                                        | Alur kritis pada tabel 13.2                                                         | Semua TC lulus sebelum go-live                   |
| Performa           | k6                                                                | Skenario sesuai NFR-01 sampai NFR-04                                                | Sebelum go-live dan setiap rilis mayor           |
| Keamanan           | npm audit, Dependabot, tinjauan OWASP ASVS                        | Dependensi dan kontrol akses                                                        | Tidak ada temuan kritis atau tinggi yang terbuka |

### 13.2 Skenario uji kritis

| ID    | Skenario                                                                | Hasil yang diharapkan                                                                             |
| ----- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| TC-01 | Dua pembayaran tunai bersamaan untuk pelanggan yang sama                | Keduanya diproses berurutan. Total dibayar tidak melebihi total tagihan. Tidak ada alokasi ganda. |
| TC-02 | Form pembayaran disubmit dua kali                                       | Hanya satu pembayaran tercatat.                                                                   |
| TC-03 | Tiga tagihan masing-masing Rp 75.000 dibayar Rp 300.000                 | Tiga tagihan lunas. Kredit pelanggan Rp 75.000.                                                   |
| TC-04 | Bendahara mengajukan pembatalan pembayaran Rp 600.000                   | Permintaan menunggu persetujuan Ketua. Setelah disetujui, saldo tagihan kembali.                  |
| TC-05 | Pengusul mencoba menyetujui permintaannya sendiri                       | Ditolak dan tercatat.                                                                             |
| TC-06 | Generate tagihan dijalankan dua kali untuk periode yang sama            | Tidak ada tagihan ganda.                                                                          |
| TC-07 | Pelanggan dinonaktifkan sebelum periode berjalan                        | Tidak mendapat tagihan untuk periode berikutnya.                                                  |
| TC-08 | Tarif diusulkan tetapi belum disetujui                                  | Generate tidak memakai tarif tersebut.                                                            |
| TC-09 | Petugas wilayah A membuka data pelanggan wilayah B melalui URL langsung | Ditolak dengan 403 dan tercatat di audit log.                                                     |
| TC-10 | Warga mencoba membuka kuitansi milik warga lain melalui ID              | Ditolak dengan 404 agar keberadaan data tidak bocor.                                              |
| TC-11 | Pembayaran dicatat dengan tanggal bayar pada periode yang sudah dikunci | Ditolak dengan pesan periode terkunci.                                                            |
| TC-12 | Setoran selisih Rp 5.000                                                | Status selisih. Alasan wajib diisi. Selisih tercatat di kas.                                      |
| TC-13 | Preview deployment dibuat                                               | Data pribadi sudah dianonimkan. Tidak ada email atau pesan WhatsApp nyata yang terkirim.          |
| TC-14 | Koneksi terputus saat transaksi pembayaran berjalan                     | Tidak ada pembayaran setengah jadi. Nomor kuitansi tidak terlewati.                               |

### 13.3 Migrasi data awal

1. Kumpulkan data warga dari buku administrasi dan spreadsheet yang ada, lalu bersihkan. Isi templat impor CSV sesuai FR-PEL-05.
2. Saldo tunggakan lama diimpor sebagai tagihan dengan sumber migrasi. Setiap baris menyimpan periode asal agar tetap bisa ditelusuri.
3. Jalankan impor di database staging dan periksa hasilnya bersama Bendahara.
4. Rekonsiliasi: total sisa tagihan per wilayah di sistem harus sama dengan total di buku manual sebelum go-live.
5. Pembayaran historis tidak diimpor sebagai transaksi, melainkan dicatat sebagai saldo awal kredit dan status tagihan.

### 13.4 User acceptance test

- UAT dilakukan selama dua minggu oleh Bendahara, Seksi Iuran, dan Sekretaris dengan skrip yang disusun dari tabel 13.2.
- Pilot dilakukan di satu RW selama satu bulan sebelum seluruh wilayah diaktifkan.
- UAT dinyatakan selesai jika tidak ada temuan kritis atau tinggi yang terbuka dan pemilik produk menandatangani berita acara.

## 14. Roadmap dan Fase

Estimasi berikut bersifat indikatif dan bergantung pada jumlah pengembang.

| Fase                  | Cakupan                                                                                                        | Output utama                                      | Estimasi                  |
| --------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------- |
| Fase 0: Fondasi       | Setup Vercel dan Neon, repositori, CI, desain UI dasar, keputusan terbuka penting                              | Lingkungan siap. PRD disetujui.                   | 2 minggu                  |
| Fase 1: Inti keuangan | Autentikasi, RBAC, wilayah, pelanggan, tarif, tagihan, pembayaran, kuitansi, audit, dashboard dasar, tunggakan | MVP keuangan yang bisa dipakai operasional        | 8 minggu                  |
| Fase 2: Warga dan kas | Setoran, kas, tutup buku, laporan lengkap, portal warga, keluhan, pengumuman, notifikasi email, WhatsApp       | Warga dan bendahara dapat bekerja penuh di sistem | 6 minggu                  |
| Fase 3: Operasional   | Pengangkutan, penyuluhan dan kesehatan, mode offline ringan untuk petugas                                      | Modul operasional lengkap                         | 5 minggu                  |
| Fase 4: Ekspansi      | Gateway pembayaran online, peta GIS, evaluasi ulang Neon Auth, analitik lanjutan                               | Keputusan lanjutan berdasarkan hasil fase 3       | Ditetapkan setelah fase 3 |

Definisi selesai untuk setiap fase:

- Semua kebutuhan prioritas M pada fase tersebut lulus kriteria penerimaannya.
- Skenario uji relevan dari Bagian 13.2 lulus.
- UAT disetujui dan checklist go-live (Bagian 11.12) terpenuhi untuk fase yang dirilis.

## 15. Risiko

| ID   | Risiko                                                | Dampak | Kemungkinan                  | Mitigasi                                                                 |
| ---- | ----------------------------------------------------- | ------ | ---------------------------- | ------------------------------------------------------------------------ |
| R-01 | Kebocoran data pribadi (NIK, nomor HP, alamat)        | Tinggi | Sedang                       | Enkripsi NIK, RBAC, audit log, anonimisasi preview, minimisasi data      |
| R-02 | Pembayaran ganda atau alokasi salah akibat konkurensi | Tinggi | Sedang                       | SELECT FOR UPDATE, idempotency key, uji TC-01 dan TC-02                  |
| R-03 | Nomor kuitansi terlewati atau duplikat                | Tinggi | Rendah                       | Sequence dalam transaksi dan constraint unik                             |
| R-04 | Koneksi database habis saat trafik tinggi             | Sedang | Sedang                       | Pool singleton, max kecil, host pooler, statement timeout                |
| R-05 | Data production ikut tersalin ke preview              | Tinggi | Tinggi jika tidak dimitigasi | Anonimisasi wajib, guard pada skrip, kunci enkripsi preview yang berbeda |
| R-06 | Job generate gagal di tengah jalan                    | Sedang | Rendah                       | Idempotent, job\_run, alert, dapat dijalankan ulang manual               |
| R-07 | Sinyal lemah di lapangan                              | Sedang | Tinggi                       | Form ringan, mobile-first, mode offline penuh pada fase 3                |
| R-08 | Biaya Vercel atau Neon melebihi perkiraan             | Sedang | Sedang                       | Alert anggaran, pemantauan compute Neon, scale-to-zero, tinjauan bulanan |
| R-09 | Perubahan tarif menimbulkan sengketa                  | Sedang | Sedang                       | Tarif berversi, snapshot di tagihan, riwayat dan dasar hukum             |
| R-10 | Ketergantungan pada vendor (Vercel dan Neon)          | Tinggi | Rendah                       | Backup logis mingguan, SQL standar, Drizzle yang portabel                |
| R-11 | Kerentanan pada dependensi atau framework             | Sedang | Sedang                       | Dependabot, patch Next.js terbaru, npm audit di CI                       |
| R-12 | Literasi digital pengurus dan warga masih rendah      | Sedang | Sedang                       | Pelatihan, panduan singkat, pendampingan awal, tombol bantuan            |
| R-13 | Paket Hobby dipakai untuk layanan instansi            | Sedang | Sedang                       | Verifikasi ketentuan penggunaan dan gunakan paket Pro                    |
| R-14 | Migrasi skema merusak deployment sebelumnya           | Tinggi | Rendah                       | Migrasi kompatibel mundur, Instant Rollback, point-in-time restore       |

## 16. Keputusan Terbuka

Setiap keputusan memiliki usulan default. Default berlaku jika pemilik keputusan belum memberikan jawaban pada batas waktu fase terkait.

| No  | Pertanyaan                                                         | Usulan default                                                  | Pemilik keputusan | Diperlukan sebelum               |
| --- | ------------------------------------------------------------------ | --------------------------------------------------------------- | ----------------- | -------------------------------- |
| 1   | Nominal tarif per kategori dan wilayah                             | Diusulkan Bendahara, disetujui Ketua                            | Ketua             | Fase 1, sebelum generate pertama |
| 2   | Tanggal jatuh tempo                                                | Tanggal 10 setiap bulan                                         | Bendahara         | Fase 1                           |
| 3   | Denda keterlambatan: ada atau tidak, bentuk, dan batas maksimum    | Nonaktif                                                        | Ketua             | Fase 1                           |
| 4   | Pembayaran online (QRIS dinamis, e-wallet) pada rilis 1.0          | Tidak. Pencatatan manual dulu.                                  | Ketua             | Fase 1 (keputusan awal)          |
| 5   | Metode login warga                                                 | Undangan melalui email atau nomor HP. OTP WhatsApp pada fase 2. | Sekretaris        | Fase 2                           |
| 6   | Ambang persetujuan Ketua untuk pembatalan pembayaran               | Rp 500.000                                                      | Ketua             | Fase 1                           |
| 7   | Masa retensi data keuangan                                         | 10 tahun                                                        | Sekretaris        | Fase 1                           |
| 8   | Penanda tangan kuitansi dan laporan                                | Bendahara untuk kuitansi, Ketua untuk laporan                   | Ketua             | Fase 1                           |
| 9   | NIK wajib atau opsional                                            | Wajib untuk warga, opsional untuk usaha                         | Sekretaris        | Fase 1                           |
| 10  | Penyedia WhatsApp dan email                                        | Dipilih setelah perbandingan biaya dan fitur                    | Ketua             | Fase 2                           |
| 11  | Pemilik akun Vercel dan Neon                                       | Akun atas nama organisasi, bukan pribadi                        | Ketua             | Fase 0                           |
| 12  | Paket Vercel                                                       | Pro                                                             | Ketua             | Fase 0                           |
| 13  | Data preview: anonim atau seed                                     | Anonim (Bagian 11.8)                                            | Ketua             | Fase 0                           |
| 14  | Mode terbit tagihan otomatis                                       | Langsung terbit                                                 | Bendahara         | Fase 1                           |
| 15  | Pejabat pengendali data pribadi sesuai UU Pelindungan Data Pribadi | Ditetapkan Ketua                                                | Ketua             | Sebelum go-live                  |

## 17. Lampiran

### A. Route handler dan endpoint utama

| Metode    | Jalur                         | Akses                     | Fungsi                                                 |
| --------- | ----------------------------- | ------------------------- | ------------------------------------------------------ |
| GET, POST | /api/auth/\[...all\]          | Publik, dengan rate limit | Autentikasi Better Auth                                |
| GET       | /api/cron/generate-tagihan    | Cron, dengan CRON\_SECRET | Generate tagihan bulanan                               |
| GET       | /api/cron/tandai-tunggakan    | Cron, dengan CRON\_SECRET | Memperbarui status tunggakan dan pengingat jatuh tempo |
| GET       | /api/cron/proses-outbox       | Cron, dengan CRON\_SECRET | Mengirim antrean notifikasi                            |
| GET       | /api/berkas/\[id\]            | Terautentikasi            | Menyajikan berkas privat setelah pemeriksaan hak akses |
| GET       | /api/kuitansi/\[id\]/pdf      | Terautentikasi            | Kuitansi PDF                                           |
| GET       | /api/tagihan/\[id\]/pdf       | Terautentikasi            | Tagihan PDF                                            |
| GET       | /api/laporan/\[jenis\]/export | Sesuai hak akses          | Ekspor laporan dalam PDF, XLSX, atau CSV               |
| POST      | /api/berkas/unggah-token      | Terautentikasi            | Token unggah sementara ke Vercel Blob                  |

Mutasi data utama dilakukan melalui Server Actions, bukan route handler.

### B. Kode permission

| Kode                      | Peran default                    |
| ------------------------- | -------------------------------- |
| pelanggan.baca            | PL, KT, SK, BD, SI, SO, SP       |
| pelanggan.ubah            | SK                               |
| tarif.usul                | BD                               |
| tarif.setujui             | KT                               |
| tagihan.generate          | SI                               |
| tagihan.terbitkan         | SI, BD                           |
| tagihan.batalkan          | SK                               |
| pembayaran.catat          | SI, BD                           |
| pembayaran.batalkan       | BD                               |
| pembayaran.setujui\_batal | BD (bukan pengusul), KT          |
| setoran.ajukan            | SI                               |
| setoran.verifikasi        | BD                               |
| kas.tulis                 | BD                               |
| periode.tutup             | BD                               |
| periode.buka              | KT                               |
| operasional.tulis         | SO                               |
| penyuluhan.tulis          | SP                               |
| keluhan.proses            | SK, SO (kendala), SI (penagihan) |
| pengumuman.tulis          | KT, SK, SP (edukasi)             |
| laporan.baca              | Sesuai Bagian 4.2                |
| pengguna.kelola           | SK                               |
| pengaturan.ubah           | KT, SK (umum), BD (keuangan)     |
| audit.baca                | PL, KT, BD                       |

### C. Jadwal job

| Job               | Jadwal UTC                          | Jadwal WIB                  | Catatan                                                                     |
| ----------------- | ----------------------------------- | --------------------------- | --------------------------------------------------------------------------- |
| generate-tagihan  | 17:05 setiap hari                   | 00:05 setiap hari           | Membuat tagihan hanya pada tanggal 1 WIB. Idempotent.                       |
| tandai-tunggakan  | 17:15 setiap hari                   | 00:15 setiap hari           | Memperbarui snapshot tunggakan dan mengirim pengingat.                      |
| proses-outbox     | Menit ke-0 setiap jam (UTC)         | Menit ke-0 setiap jam (WIB) | Scheduler eksternal; belum aktif sampai QStash ditautkan dan dikonfigurasi. |
| backup-logis      | Mingguan, dijalankan GitHub Actions | Mingguan                    | pg\_dump ke penyimpanan di luar Vercel dan Neon (NFR-07).                   |
| periksa-invariant | 17:30 setiap hari                   | 00:30 setiap hari           | Memeriksa invariant I-1 sampai I-7 (Bagian 9.6).                            |

### D. Changelog

| Versi | Tanggal          | Perubahan                                                                                                                                                                                                                                                             | Pemohon        |
| ----- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| 1.0   | 30 November 2026 | Draf awal PRD sebagai sumber kebenaran pengembangan                                                                                                                                                                                                                   | Tim pengembang |
| 1.0   | 30 November 2026 | Mencatat ADR-08: PostgreSQL lokal untuk pengembangan dan test; Neon tetap menjadi database deploy. Tidak mengubah kebutuhan pengguna atau aturan bisnis.                                                                                                              | Tim pengembang |
| 1.0   | 1 Desember 2026  | Mencatat ADR-09: satu jalur custom SQL migration runner dengan checksum, advisory lock, baseline guard, dan koneksi unpooled. Tidak mengubah kebutuhan pengguna atau aturan bisnis.                                                                                   | Tim pengembang |
| 1.0   | 1 Desember 2026  | Mengubah frekuensi pemrosesan outbox dari setiap 5 menit menjadi setiap jam (menit ke-0) atas permintaan pemilik produk.                                                                                                                                              | Pemilik produk |
| 1.0   | 1 Desember 2026  | Memperbaiki login agar meneruskan cookie Better Auth dan menambahkan lockout; menghubungkan Vercel ke Neon melalui koneksi pooled runtime dan direct migration.                                                                                                       | Tim pengembang |
| 1.0   | 1 Desember 2026  | Menyelaraskan dokumentasi bootstrap akun Ketua pertama: dipisahkan dari seed data domain dan hanya berjalan dengan flag eksplisit. Tidak mengubah aturan bisnis.                                                                                                      | Tim pengembang |
| 1.0   | 1 Desember 2026  | Mencatat ADR-10: `pembayaran.catat` diberikan kepada SI dan BD untuk menyelaraskan matriks modul dengan kebutuhan tugas Bendahara. Lampiran B diperbarui agar keputusan ini menjadi bagian PRD; tidak mengubah BR-11 atau alur maker-checker.                         | Tim pengembang |
| 1.0   | 1 Desember 2026  | Menetapkan batas satu permintaan ekspor per pengguna setiap 15 menit, dengan pencatatan jendela limit yang persisten dan atomik di PostgreSQL (ADR-13).                                                                                                               | Pemilik produk |
| 1.0   | 1 Desember 2026  | Mencatat ADR-11: seluruh penjadwalan cron otomatis dinonaktifkan atas instruksi pemilik produk. Handler tetap tersedia, tetapi tidak dijalankan sampai ada instruksi aktivasi baru. Jadwal target pada Lampiran C tetap menjadi spesifikasi, bukan konfigurasi aktif. | Pemilik produk |

### E. Sumber teknis yang diverifikasi

Sumber berikut dibuka dan dibaca pada 30 November 2026:

- Integrasi Neon di Vercel Marketplace, mode Vercel-managed, dan injeksi variabel lingkungan: [dokumentasi Neon](https://neon.com/docs/guides/vercel-managed-integration)
- Neon menggantikan Vercel Postgres untuk pembuatan database baru: [changelog Vercel](https://vercel.com/changelog/neon-now-available-on-vercel-marketplace)
- Templat Next.js, Neon, dan Better Auth sebagai referensi struktur awal: [repositori Neon](https://github.com/neondatabase/vercel-marketplace-neon)
- Next.js 16 dan persyaratan upgrade: [blog Next.js 16](https://nextjs.org/blog/next-16)
- Rilis Next.js 16.3: [blog Next.js 16.3](https://nextjs.org/blog/next-16-3)

Batasan Vercel (durasi fungsi, ukuran body, dan cron pada paket Hobby), serta praktik DDL dan driver Drizzle, berasal dari pengetahuan teknis dan wajib diverifikasi ulang dengan dokumentasi terbaru sebelum go-live.
