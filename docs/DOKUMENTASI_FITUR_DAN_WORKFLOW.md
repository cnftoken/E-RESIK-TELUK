# Dokumentasi Sistem E-RESIK Teluk

Dokumen ini menjelaskan fungsi, modul, hak akses, alur kerja, serta batasan operasional aplikasi **KPP Mulia Sejati – E-RESIK Teluk**, sistem manajemen retribusi sampah Kelurahan Teluk. Dokumentasi disusun berdasarkan implementasi repository pada branch `main`; perilaku yang belum tersedia di kode tidak dianggap sebagai fitur aktif.

## 1. Tujuan dan ruang lingkup

E-RESIK Teluk mengelola data pelanggan dan wilayah, tarif retribusi, penerbitan tagihan, pencatatan pembayaran, setoran petugas, kas, tunggakan, layanan keluhan warga, kegiatan pengangkutan sampah, penyuluhan, pengumuman, laporan, serta administrasi pengguna.

Aplikasi memiliki dua area utama:

- **Area publik dan autentikasi** untuk halaman informasi, login, pendaftaran warga, undangan pengurus, dan pemulihan kata sandi.
- **Area aplikasi setelah login** yang menampilkan dashboard pengurus atau portal warga sesuai peran dan izin pengguna.

Sumber data utama berada di PostgreSQL. Akses data dilakukan melalui Drizzle ORM. Autentikasi menggunakan Better Auth, sedangkan antarmuka menggunakan Next.js App Router.

## 2. Peran pengguna dan kontrol akses

Akses fitur ditentukan oleh role dan permission. Menu yang tidak diizinkan disembunyikan dari navigasi, dan operasi server juga memeriksa permission. Menyembunyikan menu bukan satu-satunya lapisan keamanan.

| Peran                                   | Tanggung jawab dan akses utama                                                                                                                                                                                        |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pelindung (`PELINDUNG`)                 | Membaca dashboard, data pelanggan, tarif, tagihan, pembayaran, tunggakan, setoran, kas, laporan, dan audit. Bersifat pemantauan.                                                                                               |
| Ketua (`KETUA`)                         | Pengawasan dan tata kelola: data pelanggan, wilayah/kategori, persetujuan tarif, pembukaan periode, pengumuman, pengguna, pengaturan, laporan, audit, serta persetujuan pembatalan pembayaran.                        |
| Sekretaris (`SEKRETARIS`)               | Administrasi pelanggan, wilayah/kategori, pengguna sesuai delegasi, pengaturan administratif, keluhan umum, pengumuman, akses baca pembayaran/tagihan/tunggakan/setoran/kas, dan laporan.                                                                                                 |
| Bendahara (`BENDAHARA`)                 | Pengelolaan keuangan: membaca rekap pembayaran untuk rekonsiliasi, memvalidasi setoran, mengelola kas, mengusulkan tarif, dan menyusun laporan. Tidak memvalidasi atau menyetujui pembayaran pelanggan satu per satu. |
| Seksi Iuran (`SEKSI_IURAN`)             | Operasional penagihan: memvalidasi pembayaran terhadap tagihan dan uang yang diterima, mencatat pembayaran pelanggan, mengajukan setoran, dan memproses keluhan sesuai permission/wilayah.                            |
| Seksi Operasional (`SEKSI_OPERASIONAL`) | Pengelolaan operasional pengangkutan, kendala lapangan, data pelanggan yang diperlukan, keluhan, dan laporan.                                                                                                         |
| Seksi Penyuluhan (`SEKSI_PENYULUHAN`)   | Pengelolaan kegiatan penyuluhan, peserta, dokumentasi, pengumuman, dan laporan.                                                                                                                                       |
| Warga (`WARGA`)                         | Mengakses portal pribadi dan mengajukan/melihat keluhan. Data pelanggan hanya tampil bila akun tertaut dengan data pelanggan.                                                                                         |

### Prinsip akses

- Role menentukan himpunan permission melalui matriks `ROLE_PERMISSIONS`.
- Pemeriksaan akses halaman dilakukan di lapisan server; server action juga memvalidasi sesi dan permission.
- Data pelanggan tertentu dibatasi berdasarkan keterkaitan akun warga.
- Seksi Iuran dan Seksi Operasional wajib memiliki wilayah tugas; daftar dan operasi yang relevan memvalidasi cakupan wilayah pada server. Data keluhan dan operasional pengangkutan untuk Seksi Operasional juga dibatasi ke wilayah akun.
- Akun warga hasil pendaftaran mandiri langsung aktif; data pelanggan dan akun dibuat bersamaan.
- Akun pengurus dibuat melalui undangan, bukan pendaftaran mandiri.

## 3. Modul dan fungsi aplikasi

### 3.1 Halaman publik dan autentikasi

| Halaman            | Fungsi                                                              |
| ------------------ | ------------------------------------------------------------------- |
| `/`                | Halaman beranda/informasi aplikasi.                                 |
| `/login`           | Login menggunakan email dan kata sandi.                             |
| `/register`        | Pendaftaran mandiri pelanggan baru dengan aktivasi langsung.        |
| `/forgot-password` | Menampilkan informasi bahwa pemulihan melalui email belum tersedia. |
| `/invite`          | Alur undangan akun untuk pengurus.                                  |
| `/invite/accept`   | Menerima undangan dan menyelesaikan pembuatan akun.                 |
| `/setup`           | Membuat akun Ketua pertama ketika belum ada pengguna.               |

Autentikasi dikelola Better Auth. Login memiliki pembatasan percobaan yang diperbarui secara atomik. Endpoint pendaftaran publik Better Auth langsung tidak menjadi jalur pembuatan akun warga; pendaftaran warga melewati alur aplikasi yang memvalidasi data, mencegah duplikasi, lalu langsung membuat akun dan data pelanggan aktif. Pengiriman email reset belum dikonfigurasi, sehingga halaman lupa kata sandi tidak mengklaim instruksi telah dikirim.

### 3.2 Dashboard

Route: `/dashboard`

Dashboard menyajikan ringkasan operasional dan keuangan berdasarkan data yang tersedia serta permission pengguna. Dashboard membantu pengurus memantau kondisi pelanggan, tagihan, pembayaran, tunggakan, dan aktivitas penting tanpa membuka setiap modul satu per satu.

### 3.3 Portal warga

Route: `/portal`

Portal menampilkan informasi yang relevan bagi warga yang sudah login dan memiliki relasi ke data pelanggan, termasuk:

- Ringkasan data pelanggan tertaut.
- Tagihan dan status pembayaran milik pelanggan tersebut.
- Riwayat pembayaran.
- Informasi pengangkutan yang dipublikasikan untuk cakupan wilayah terkait.
- Kegiatan penyuluhan yang tersedia untuk warga.
- Pengumuman aktif yang sesuai target wilayah/kategori.
- Keluhan yang pernah dibuat warga dan status penanganannya.

Akun hasil pendaftaran mandiri selalu dibuat bersamaan dengan data pelanggan. Akun pelanggan baru selalu dibuat bersamaan dengan data pelanggan. Undangan hanya untuk pengurus; akun warga tidak dapat dibuat melalui undangan atau ditautkan secara manual. Akun historis tanpa relasi pelanggan harus ditangani administrator melalui koreksi data yang terkontrol.

### 3.4 Pembayaran pelanggan dan setoran petugas

Pembagian tanggung jawab pembayaran harus dibedakan dari validasi setoran:

1. **Seksi Iuran memvalidasi pembayaran pelanggan.** Sebelum mencatat transaksi, petugas memastikan pelanggan dan tagihan/periode sesuai, memeriksa sisa tagihan serta nominal, dan memastikan uang benar-benar diterima.
2. Setelah validasi, Seksi Iuran mencatat pembayaran. Catatan langsung memperbarui ledger/tagihan dan kuitansi; tidak ada persetujuan Bendahara per transaksi.
3. **Bendahara memvalidasi setoran, bukan pembayaran pelanggan.** Bendahara memeriksa rekap pembayaran yang telah dicatat Seksi Iuran, mencocokkannya dengan uang fisik yang diserahkan, lalu mengonfirmasi setoran jika cocok atau mencatat selisih beserta keterangannya.
4. Bendahara tidak mengubah rincian pembayaran asal dan tidak melakukan pemeriksaan ulang/approval satu per satu. Pembatalan pembayaran tetap memerlukan alasan dan persetujuan Ketua.

### 3.5 Pengguna dan pendaftaran warga

Route administrasi: `/pengguna`

Fitur administrasi pengguna mencakup daftar akun, aktivasi/nonaktivasi, undangan akun pengurus, serta pengelolaan akun pengurus. Pendaftaran mandiri membuat akun dan data pelanggan dalam satu alur dengan kompensasi penghapusan akun jika penyimpanan pelanggan gagal; penautan manual akun ke pelanggan tidak tersedia. Peran akun yang sudah dibuat tidak dapat diubah dari daftar pengguna; role ditetapkan saat undangan dibuat. Undangan hanya tersedia untuk akun pengurus. Ketua dapat mengundang seluruh role pengurus; Sekretaris hanya dapat mengundang seksi Iuran, Operasional, dan Penyuluhan. Akun Warga hanya dibuat melalui pendaftaran mandiri.

**Alur pendaftaran pelanggan mandiri:**

1. Warga baru mengisi nama lengkap, NIK, alamat, RT, RW, wilayah, kategori pelanggan, nomor telepon, email, password, dan konfirmasi password.
2. Wilayah dan kategori diambil dari data master aktif. Nomor telepon harus diawali `08` dan dinormalisasi di server.
3. Nomor pelanggan dibuat otomatis dari nomor telepon pertama dan menjadi identitas permanen. Perubahan nomor telepon oleh admin tidak mengubah nomor pelanggan.
4. Sistem menolak pendaftaran jika NIK, nomor telepon, atau email sudah digunakan. Jika NIK atau nomor telepon sudah tercatat, pendaftaran ditolak dan warga diarahkan login jika sudah memiliki akun atau menghubungi admin.
5. NIK dienkripsi saat disimpan; hash HMAC digunakan untuk pemeriksaan duplikasi NIK dan nomor telepon.
6. Sistem membuat akun warga melalui Better Auth, lalu membuat data pelanggan dalam transaksi database. Jika penyimpanan pelanggan gagal, sistem mencoba menghapus akun yang baru dibuat sebagai kompensasi; kedua operasi tersebut bukan satu transaksi database atomik.
7. Warga dapat langsung login. Pelanggan lama tidak mendaftar ulang; lupa password diajukan kepada admin untuk verifikasi dan reset.
8. Akun pengurus tetap dibuat melalui undangan.

### 3.5 Pelanggan

Route: `/pelanggan`

Mengelola master data pelanggan retribusi, termasuk:

- Nomor pelanggan dan nama.
- NIK yang disimpan dalam bentuk terenkripsi.
- Alamat, RT/RW, wilayah, dan kategori.
- Status pelanggan: aktif, nonaktif, atau pindah.
- Nomor telepon dan email.
- Detail pelanggan, tambah, ubah, pencarian, dan penyaringan sesuai izin. Pembuatan melalui administrasi juga membuat akun Warga yang tertaut; password acak awal tidak dibagikan dan admin menetapkan password setelah verifikasi identitas.

Nomor pelanggan dibuat otomatis dari nomor telepon saat data pelanggan baru dibuat dan tetap permanen ketika nomor kontak diperbarui. Data NIK tidak disimpan sebagai teks biasa; aplikasi menggunakan utilitas enkripsi untuk melindungi nilai sensitif.

### 3.6 Wilayah

Route: `/wilayah`

Mengelola struktur wilayah bertingkat (RW, RT, dan Blok) menggunakan relasi induk-anak. Sistem memvalidasi tingkat wilayah, status aktif wilayah induk, kode unik, serta mencegah perubahan relasi yang membentuk siklus hierarki. Wilayah dipakai untuk pengelompokan pelanggan dan penargetan operasional/pengumuman.

### 3.7 Kategori pelanggan

Route: `/kategori`

Mengelola kode, nama, deskripsi, dan status aktif kategori pelanggan. Kategori digunakan dalam pengelompokan pelanggan dan penentuan tarif. Kategori aktif tersedia untuk pemilihan saat pendaftaran warga.

### 3.8 Tarif

Route: `/tarif`

Tarif mendefinisikan nominal retribusi berdasarkan kategori dan rentang masa berlaku. Siklus status tarif mencakup draft, menunggu persetujuan, disetujui, ditolak, dan tidak aktif.

Alur umum:

1. Petugas yang berwenang membuat atau mengusulkan tarif.
2. Tarif diajukan untuk persetujuan.
3. Role yang memiliki izin persetujuan meninjau dan menyetujui/menolak usulan.
4. Tarif disetujui menjadi dasar pembuatan tagihan untuk kategori dan periode yang masa berlakunya sesuai.

Riwayat dan status persetujuan dipertahankan agar perubahan tarif dapat ditelusuri.

### 3.9 Tagihan

Route utama: `/tagihan`; route terkait: `/tagihan/generate`, `/tagihan/draft`, `/tagihan/[id]`

Fungsi tagihan:

- Membuat tagihan per pelanggan dan periode berdasarkan tarif yang disetujui.
- Membatasi cakupan generate menurut wilayah/kategori jika parameter tersebut dipilih.
- Menghasilkan nomor tagihan.
- Menyimpan nominal, periode, jatuh tempo, dan snapshot pengaturan tagihan ketika diterbitkan.
- Menampilkan detail, status, dan kuitansi.
- Mengelola draft, penerbitan, dan pembatalan sesuai permission.

Status tagihan: draft, terbit, sebagian, lunas, dan dibatalkan.

Pembuatan tagihan mencegah duplikasi untuk pelanggan-periode yang sama. Saldo kredit pelanggan yang tersedia dapat dialokasikan otomatis ke tagihan terbuka menggunakan urutan FIFO (tagihan yang lebih dahulu jatuh tempo diprioritaskan).

**Alur umum tagihan:**

1. Pastikan pelanggan aktif memiliki kategori dan tarif disetujui yang berlaku pada periode tagihan.
2. Petugas menjalankan generate tagihan untuk periode yang dipilih.
3. Sistem melewati tagihan yang sudah ada dan melaporkan jumlah dibuat/dilewati.
4. Petugas berwenang menerbitkan tagihan.
5. Warga/petugas dapat melihat detail tagihan dan kuitansi sesuai hak akses.
6. Pembayaran yang dicatat memperbarui jumlah dibayar dan status tagihan.

### 3.10 Pembayaran

Route: `/pembayaran`; detail: `/pembayaran/[id]`; kuitansi: `/pembayaran/[id]/kuitansi`

Pembayaran dicatat oleh petugas, bukan diproses melalui payment gateway otomatis. Metode yang tersedia meliputi tunai, transfer, QRIS, e-wallet, dan lainnya.

Fungsi utama:

- Mencatat pembayaran terhadap tagihan/pelanggan.
- Menghasilkan nomor transaksi dan kuitansi.
- Menampilkan detail pembayaran.
- Mengelola pembatalan pembayaran melalui permission dan persetujuan yang sesuai.
- Menjaga konsistensi saldo tagihan dan ledger pembayaran.

Pembatalan bukan penghapusan tanpa jejak. Perubahan status dan dampak keuangan dicatat agar histori transaksi tetap dapat diaudit. Alokasi pembayaran ke tagihan dan pembalikan alokasi ditangani sebagai entri ledger.

### 3.11 Tunggakan

Route: `/tunggakan`; detail: `/tunggakan/[id]`

Menampilkan kewajiban yang belum dilunasi, termasuk nomor tunggakan, pelanggan, nominal, status, waktu penagihan, dan petugas. Status tunggakan meliputi terbuka, dalam penagihan, lunas, dan dibatalkan.

Petugas dengan permission `tunggakan.proses` dapat memulai penagihan dan mencatat riwayat tindak lanjut berisi tanggal, hasil komunikasi/kunjungan, catatan, serta identitas petugas. Setiap catatan disimpan sebagai histori append-only dan tidak dapat diubah atau dihapus. Pencatatan otomatis memindahkan tunggakan terbuka ke status dalam penagihan. Seksi Iuran hanya dapat mencatat tindak lanjut untuk pelanggan di wilayah tugasnya; Ketua dapat melakukan pengawasan lintas wilayah. Pelunasan pembayaran memperbarui status terkait. Pembatalan tunggakan memerlukan permission khusus dan alasan.

### 3.12 Setoran

Route: `/setoran`; tambah: `/setoran/tambah`; detail: `/setoran/[id]`

Setoran merekonsiliasi pembayaran yang diterima petugas dengan uang yang diserahkan kepada bendahara.

Alur:

1. Petugas memilih periode dan pembayaran yang menjadi bagian setoran.
2. Sistem menghitung total nominal berdasarkan pembayaran terpilih.
3. Petugas mengajukan setoran dengan jumlah aktual yang disetor dan catatan selisih bila diperlukan.
4. Bendahara memeriksa rincian pembayaran dan total.
5. Bendahara memverifikasi setoran atau menandai adanya selisih sesuai prosedur.
6. Status, petugas, waktu, dan verifikator tersimpan.

Status setoran meliputi diajukan, diverifikasi, dan selisih. Rincian pembayaran yang tergabung dalam setoran tetap dapat diperiksa pada halaman detail.

### 3.13 Kas

Route: `/kas`; detail: `/kas/[id]`; tambah: `/kas/tambah`

Modul kas mencatat pembukuan kas organisasi per periode, termasuk pembukaan buku kas, transaksi kas masuk/keluar melalui form khusus, dan penutupan. Penutupan menghitung setoran yang sudah diverifikasi menggunakan nominal fisik yang disetor dan transaksi kas manual. Penutupan ditolak jika masih ada setoran yang menunggu verifikasi. Buku kas yang dibuka kembali dapat menerima transaksi dan ditutup ulang.

Pencatatan kas berbeda dari pencatatan pembayaran pelanggan: pembayaran adalah transaksi penerimaan retribusi, sedangkan kas merepresentasikan pembukuan penerimaan/pengeluaran organisasi. Akses operasi kas bergantung pada permission baca/tulis.

### 3.14 Keluhan warga

Route: `/keluhan`; detail: `/keluhan/[id]`

Warga yang memiliki data pelanggan tertaut dapat membuat tiket keluhan dengan judul dan deskripsi. Sistem membuat nomor tiket unik. Pengurus yang memiliki izin memproses keluhan dapat menetapkan petugas, mengubah status, dan menambahkan catatan penanganan.

Status keluhan: baru, diproses, selesai, dan ditolak. Warga dapat melihat keluhan miliknya beserta perkembangan statusnya; pengurus dapat mencari dan menyaring daftar keluhan.

### 3.15 Pengangkutan sampah dan operasional lapangan

Route: `/pengangkutan`

Modul operasional mengelola:

- Wilayah dan rute pengangkutan.
- Kendaraan dan kapasitas.
- Petugas lapangan.
- Jadwal pengangkutan, tanggal, frekuensi, target wilayah, rute, kendaraan, dan petugas.
- Status jadwal: draft, dipublikasikan, selesai, atau dibatalkan.
- Status realisasi: selesai, sebagian, atau batal.
- Kendala operasional yang terkait wilayah/jadwal.
- Catatan dan dokumentasi foto.

Jadwal dapat dipublikasikan agar informasi yang sesuai cakupan warga tampil di portal. Realisasi dicatat setelah pelaksanaan. Dokumentasi foto pengangkutan hanya dapat diunggah setelah realisasi dicatat. Berkas diperiksa berdasarkan metadata, ukuran/jumlah, dan signature konten sebelum disimpan. File yang gagal disimpan ke database dibersihkan dari storage bila memungkinkan.

Status kendala: buka, ditangani, dan selesai. Modul ini juga menyimpan audit aktivitas perubahan.

### 3.16 Penyuluhan dan kegiatan warga

Route: `/penyuluhan`

Mengelola kegiatan sosialisasi, edukasi, kerja bakti, dan pemeriksaan kesehatan lingkungan. Informasi kegiatan mencakup judul, jenis, jadwal, lokasi, deskripsi, penanggung jawab, status, dan visibilitas publik.

Fitur peserta mencatat warga/pelanggan yang diundang atau terlibat serta status kehadiran. Dokumentasi foto dapat ditambahkan pada kegiatan. Status kegiatan: draft, terjadwal, berlangsung, selesai, dan dibatalkan. Kegiatan yang ditandai publik dapat ditampilkan pada portal sesuai aturan publikasi.

### 3.17 Pengumuman

Route: `/pengumuman`; detail: `/pengumuman/[id]`

Pengurus dapat membuat pengumuman dengan jenis umum, pengangkutan, penyuluhan, atau tagihan. Pengumuman mendukung prioritas, target wilayah, target kategori, waktu publikasi, masa kedaluwarsa, dan arsip.

Pengumuman hanya tampil pada portal bila sudah dipublikasikan, belum diarsipkan, sudah mencapai waktu publikasi, belum kedaluwarsa, dan sesuai target wilayah/kategori warga.

### 3.18 Laporan dan ekspor

Route: `/laporan`

Modul laporan menyediakan ringkasan dan data untuk pemantauan administrasi/keuangan. Ekspor yang didukung adalah CSV, XLSX, dan PDF.

- Ekspor hingga 10.000 baris dikirim sebagai unduhan langsung.
- Ekspor lebih besar dibuat sebagai pekerjaan persisten (job) di database dan diproses terpisah.
- Hasil job tersedia melalui tautan privat selama 24 jam.
- Unduhan memerlukan sesi pemilik job, permission laporan, dan tautan bertanda tangan yang belum kedaluwarsa.
- Penyimpanan file mengikuti adapter storage lokal atau Vercel Blob privat.

Endpoint pemrosesan job dilindungi secret cron. Scheduler otomatis untuk ekspor saat ini dinonaktifkan; permintaan ekspor dari halaman laporan memicu pemrosesan job secara langsung. Worker juga dapat dipanggil manual oleh operator dengan kredensial server yang benar.

### 3.19 Audit

Route: `/audit`

Mencatat aktivitas penting pengguna dan perubahan entitas, termasuk aksi, pelaku, entitas yang berubah, identitas entitas, serta data perubahan yang relevan. Audit digunakan untuk penelusuran dan akuntabilitas; akses baca dibatasi permission.

### 3.20 Pengaturan

Route: `/settings`

Menyediakan pengaturan aplikasi yang memengaruhi operasional, termasuk konfigurasi periode dan snapshot pengaturan tagihan. Nilai snapshot pada tagihan yang sudah diterbitkan dipertahankan agar perubahan pengaturan berikutnya tidak mengubah dokumen historis yang sudah dibuat.

## 4. Workflow lintas modul

### 4.1 Persiapan awal organisasi

1. Jalankan migrasi database.
2. Buat akun Ketua pertama melalui `/setup` ketika belum ada pengguna (atau bootstrap CLI sesuai dokumentasi deployment).
3. Ketua/administrator mengundang akun pengurus dan menetapkan role.
4. Lengkapi master wilayah dan kategori.
5. Daftarkan pelanggan dan tetapkan wilayah/kategori serta status aktif.
6. Siapkan tarif dan selesaikan proses persetujuan sebelum membuat tagihan.

### 4.2 Siklus bulanan retribusi

1. Periksa pelanggan aktif dan kelengkapan kategori.
2. Pastikan tarif disetujui dan berlaku pada periode yang akan ditagihkan.
3. Generate tagihan untuk periode, wilayah, atau kategori yang dibutuhkan.
4. Periksa hasil generate, termasuk jumlah tagihan baru dan yang dilewati.
5. Terbitkan tagihan oleh role yang berwenang.
6. Catat pembayaran yang diterima melalui modul pembayaran.
7. Cetak/berikan kuitansi dan pantau status tagihan.
8. Lakukan penagihan untuk saldo yang belum lunas.
9. Petugas mengajukan setoran pembayaran yang dikumpulkan.
10. Bendahara memverifikasi setoran dan mencatat transaksi kas.
11. Tutup periode setelah rekonsiliasi sesuai kewenangan.
12. Gunakan laporan dan audit untuk pemeriksaan.

### 4.3 Siklus keluhan

1. Warga masuk ke portal dan mengirim keluhan.
2. Sistem membuat tiket berstatus baru.
3. Petugas berwenang membuka tiket, menetapkan penanggung jawab, dan memperbarui status menjadi diproses.
4. Petugas menambahkan catatan penanganan.
5. Setelah tindakan selesai, status diperbarui menjadi selesai atau ditolak.
6. Warga melihat status terakhir pada portal.

### 4.4 Siklus pengangkutan

1. Pengurus operasional menyiapkan wilayah, rute, kendaraan, dan petugas lapangan.
2. Buat jadwal berdasarkan tanggal/frekuensi dan target wilayah.
3. Publikasikan jadwal agar dapat dilihat warga yang menjadi target.
4. Setelah kegiatan, catat realisasi dan kendala.
5. Unggah foto dokumentasi setelah realisasi dicatat.
6. Selesaikan kendala dan jadwal sesuai kondisi lapangan.

### 4.5 Siklus penyuluhan

1. Buat kegiatan beserta jenis, tanggal, lokasi, penanggung jawab, dan deskripsi.
2. Atur visibilitas publik bila kegiatan perlu ditampilkan di portal.
3. Kelola daftar peserta dan kehadiran.
4. Perbarui status kegiatan dari draft/terjadwal menjadi berlangsung lalu selesai atau dibatalkan.
5. Tambahkan dokumentasi kegiatan.

## 5. Status domain penting

| Entitas                | Status                                                       |
| ---------------------- | ------------------------------------------------------------ |
| Pelanggan              | Aktif, nonaktif, pindah                                      |
| Pendaftaran warga      | Berhasil langsung aktif atau ditolak saat validasi/duplikasi |
| Tarif                  | Draft, menunggu persetujuan, disetujui, ditolak, tidak aktif |
| Tagihan                | Draft, terbit, sebagian, lunas, dibatalkan                   |
| Pembayaran             | Aktif, dibatalkan                                            |
| Tunggakan              | Terbuka, dalam penagihan, lunas, dibatalkan                  |
| Setoran                | Diajukan, diverifikasi, selisih                              |
| Buku kas               | Draft, ditutup, dibuka kembali                               |
| Keluhan                | Baru, diproses, selesai, ditolak                             |
| Pengangkutan           | Draft, dipublikasikan, selesai, dibatalkan                   |
| Realisasi pengangkutan | Selesai, sebagian, batal                                     |
| Kendala operasional    | Buka, ditangani, selesai                                     |
| Penyuluhan             | Draft, terjadwal, berlangsung, selesai, dibatalkan           |
| Job ekspor laporan     | Berjalan, selesai, gagal                                     |

## 6. Navigasi route aplikasi

| Area         | Route                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------- |
| Publik       | `/`                                                                                          |
| Autentikasi  | `/login`, `/register`, `/forgot-password`, `/reset-password`                                 |
| Undangan     | `/invite`, `/invite/accept`                                                                  |
| Setup awal   | `/setup`                                                                                     |
| Dashboard    | `/dashboard`                                                                                 |
| Portal warga | `/portal`                                                                                    |
| Pengguna     | `/pengguna`                                                                                  |
| Pelanggan    | `/pelanggan`, `/pelanggan/tambah`, `/pelanggan/[id]`, `/pelanggan/[id]/edit`                 |
| Wilayah      | `/wilayah`, `/wilayah/tambah`, `/wilayah/[id]`, `/wilayah/[id]/edit`                         |
| Kategori     | `/kategori`, `/kategori/tambah`, `/kategori/[id]`, `/kategori/[id]/edit`                     |
| Tarif        | `/tarif`, `/tarif/tambah`, `/tarif/[id]`, `/tarif/[id]/edit`                                 |
| Tagihan      | `/tagihan`, `/tagihan/generate`, `/tagihan/draft`, `/tagihan/[id]`, `/tagihan/[id]/kuitansi` |
| Pembayaran   | `/pembayaran`, `/pembayaran/tambah`, `/pembayaran/[id]`, `/pembayaran/[id]/kuitansi`         |
| Tunggakan    | `/tunggakan`, `/tunggakan/[id]`                                                              |
| Setoran      | `/setoran`, `/setoran/tambah`, `/setoran/[id]`                                               |
| Kas          | `/kas`, `/kas/tambah`, `/kas/[id]`                                                           |
| Keluhan      | `/keluhan`, `/keluhan/[id]`                                                                  |
| Pengangkutan | `/pengangkutan`                                                                              |
| Penyuluhan   | `/penyuluhan`                                                                                |
| Pengumuman   | `/pengumuman`, `/pengumuman/[id]`                                                            |
| Sistem       | `/laporan`, `/audit`, `/settings`                                                            |

Route API internal untuk autentikasi, ekspor, kas, pembayaran, setoran, tagihan, tarif, tunggakan, dokumentasi operasional, cron, dan health check bukan halaman navigasi pengguna. Endpoint tersebut tetap menerapkan validasi autentikasi/otorisasi atau secret sesuai jenis operasinya.

## 7. Keamanan, konsistensi, dan pencatatan

- **Autentikasi:** sesi dikelola Better Auth; endpoint sign-in/sign-out tersedia melalui API.
- **Otorisasi:** role dan permission diperiksa pada sisi server, termasuk server action dan halaman terlindungi.
- **Pembatasan percobaan:** login dan pendaftaran memiliki rate limiting.
- **Data sensitif:** NIK pelanggan dienkripsi; secret aplikasi disediakan melalui environment variables.
- **Integritas transaksi:** operasi keuangan penting menggunakan transaksi database, constraint, indeks, dan ledger untuk menjaga konsistensi.
- **Audit:** aksi penting dicatat bersama identitas aktor dan perubahan data.
- **File privat:** ekspor dan dokumentasi menggunakan storage adapter; akses file dikontrol oleh endpoint aplikasi.
- **Waktu:** pengolahan tanggal operasional menggunakan zona waktu aplikasi `Asia/Jakarta`/WIB.
- **Penghapusan dan pembatalan:** beberapa data historis dipertahankan melalui status dan audit, bukan dihapus tanpa jejak.

## 8. Integrasi dan batasan operasional yang perlu diketahui

1. **Pembayaran:** aplikasi mencatat pembayaran yang diterima petugas. Tidak ada indikasi integrasi payment gateway aktif pada alur yang didokumentasikan.
2. **Notifikasi eksternal:** konfigurasi yang didokumentasikan menggunakan `NOTIF_DRIVER=dry-run`. Jangan menganggap email/WhatsApp operasional benar-benar dikirim sampai adapter provider tersedia dan diuji.
3. **Ekspor laporan besar:** pemrosesan job memakai worker dan storage privat. Scheduler otomatis dinonaktifkan; job dipicu oleh permintaan ekspor atau worker manual yang terautentikasi.
4. **Pendaftaran pelanggan:** pendaftaran mandiri membuat data pelanggan dan akun aktif sekaligus. Nomor pelanggan dibuat dari nomor telepon pertama berformat `08` dan tidak berubah ketika nomor kontak diperbarui.
5. **Pelanggan lama:** pelanggan yang sudah memiliki data/akun tidak mendaftar ulang. Jika lupa password, Ketua atau Sekretaris memverifikasi identitas dan melakukan reset melalui manajemen pengguna; semua sesi lama dicabut.
6. **Data awal:** migrasi tidak mengisi data contoh/domain. Organisasi perlu menyiapkan wilayah, kategori, pelanggan, tarif, serta akun pengurus.
7. **Cron:** endpoint cron memerlukan `CRON_SECRET`; jangan membuka endpoint worker tanpa autentikasi.
8. **Pemulihan kata sandi:** reset pelanggan dilakukan oleh Ketua atau Sekretaris setelah verifikasi identitas. Admin menetapkan password baru melalui Better Auth dan seluruh sesi pelanggan dicabut; reset mandiri melalui email belum diaktifkan.

## 9. Operasi dan pemeliharaan teknis

Persyaratan runtime dan langkah instalasi rinci berada di [README.md](../README.md). Ringkasan perintah:

```bash
pnpm install
cp .env.example .env.local
pnpm db:up
pnpm db:migrate
pnpm dev
```

Pemeriksaan kualitas yang tersedia:

```bash
pnpm lint
pnpm typecheck
pnpm format:check
pnpm test
pnpm test:integration
pnpm test:e2e
pnpm check:readiness
```

`pnpm check:readiness` menjalankan rangkaian pemeriksaan lengkap dan memerlukan database pengujian khusus yang aman untuk di-reset. Jangan arahkan pemeriksaan database ke database produksi.

Migrasi database disimpan di folder `migrations/`; setiap migrasi baru harus ditambahkan berurutan dan didokumentasikan di [migrations/README.md](../migrations/README.md). Perubahan schema Drizzle harus konsisten dengan migrasi SQL.

## 10. Peta kode utama

| Lokasi                 | Tanggung jawab                                                                    |
| ---------------------- | --------------------------------------------------------------------------------- |
| `src/app/`             | Halaman Next.js, route API, layout, dan komposisi antarmuka.                      |
| `src/app/(auth)/`      | Halaman autentikasi, registrasi, dan undangan.                                    |
| `src/app/(dashboard)/` | Dashboard pengurus, portal warga, dan seluruh modul administrasi.                 |
| `src/server/actions/`  | Server actions: validasi input, pemeriksaan sesi/permission, pemanggilan layanan. |
| `src/server/services/` | Aturan bisnis, transaksi database, query, audit, dan workflow.                    |
| `src/server/auth/`     | Pemeriksaan akses halaman dan permission.                                         |
| `src/db/schema/`       | Definisi tabel, relasi, enum, indeks, dan constraint Drizzle.                     |
| `migrations/`          | Migrasi struktur dan integritas database.                                         |
| `src/lib/domain/`      | Role, permission, status domain, dan label.                                       |
| `src/lib/`             | Konfigurasi, enkripsi, validasi, waktu, format mata uang, storage, dan utilitas.  |
| `scripts/`             | Migrasi, bootstrap admin, dan pemeriksaan kesiapan.                               |

---

**Pemeliharaan dokumen:** perbarui dokumen ini setiap kali route, permission, status workflow, skema domain, atau integrasi operasional berubah. Jika dokumentasi dan implementasi berbeda, perilaku kode aktif menjadi acuan sampai dokumentasi diperbarui.

## 11. Dokumentasi detail per role

### Konsistensi navigasi dan permission modul

Navigasi sidebar menggunakan pemeriksaan any-permission untuk modul yang dapat dibaca dan/atau memiliki workflow tindakan. Tagihan ditampilkan jika pengguna memiliki salah satu permission baca, generate, terbitkan, atau batalkan; Pembayaran ditampilkan untuk baca, catat, batalkan, atau persetujuan pembatalan; Tunggakan mengikuti permission baca untuk navigasi dan permission `tunggakan.proses` untuk tindak lanjut; Setoran mengikuti permission ajukan atau verifikasi; Kas mengikuti permission baca atau tulis. Halaman Setoran hanya dapat dibuka oleh role pengaju atau verifikator. Wilayah dan Kategori ditampilkan bagi role pengurus yang memiliki `dashboard.baca`, selaras dengan guard halaman dan list action; hanya Ketua dan Sekretaris yang memiliki `wilayah.kelola` untuk mutasi. Tindakan mutasi tetap divalidasi terpisah pada server action/service.

Dokumentasi terpisah untuk seluruh delapan role yang terdaftar pada `UserRole` tersedia di [docs/roles/README.md](./roles/README.md). Setiap dokumen mencatat permission eksplisit dari `ROLE_PERMISSIONS`, modul/fungsi, batasan, menu sidebar aktual, dan catatan implementasi. Dokumen tersebut merupakan pemetaan kondisi kode pada branch `main`, bukan rancangan kewenangan baru.

Catatan audit: filter menu kini diselaraskan dengan permission baca dan workflow. Akses halaman, cakupan data, dan tindakan backend tetap memiliki guard masing-masing; dokumentasi role mencatat perbedaan antara akses baca dan hak mutasi.


## Persetujuan Pengeluaran dan Pengesahan Laporan Keuangan

### Pengeluaran

Bendahara dapat mencatat pengeluaran di bawah Rp100.000 secara langsung. Pengeluaran mulai Rp100.000 wajib menjadi permintaan persetujuan Ketua dan belum membuat jurnal kas. Ketua memutuskan melalui `/persetujuan`; persetujuan memeriksa ulang status buku kas dan saldo dalam transaksi database yang sama dengan pembuatan jurnal. Penolakan wajib memiliki alasan. Bendahara melihat riwayat permintaannya di `/keuangan`.

### Laporan bulanan

Bendahara mengajukan snapshot laporan melalui `/laporan` setelah buku kas ditutup. Snapshot mencakup saldo awal, pemasukan, pengeluaran, saldo akhir, jumlah transaksi pengeluaran, serta waktu penutupan. Ketua memeriksa snapshot dan dapat membuka rincian buku kas sebelum mengesahkan. Sistem menolak pengesahan bila buku kas telah berubah. Setelah laporan disahkan, buku kas tidak dapat dibuka kembali melalui aksi biasa. Koreksi laporan resmi memerlukan proses koreksi berversi yang terpisah.

### Audit dan integritas

Pengajuan, keputusan, dan alasan dicatat pada audit log. Pengaju tidak dapat memutus pengajuannya sendiri. Status persetujuan hanya dapat berubah satu kali dari menunggu ke disetujui/ditolak. Permintaan yang ditolak tidak membuat jurnal pengeluaran.


## Pembatalan tagihan warga

Seksi Iuran hanya mengajukan pembatalan tagihan terbit yang belum dibayar dan berada pada wilayah tugasnya. Ketua memeriksa snapshot pengajuan, membuka detail tagihan, lalu menyetujui atau menolak. Persetujuan mengubah status menjadi dibatalkan tanpa menghapus histori; penolakan wajib disertai alasan. Seluruh tindakan dicatat dalam audit log.


Alur pembatalan tagihan sudah menggunakan maker-checker: Seksi Iuran mengajukan dalam wilayah tugas, Ketua memutus dari antrean Persetujuan, dan sistem memvalidasi ulang status/pembayaran sebelum membatalkan.
