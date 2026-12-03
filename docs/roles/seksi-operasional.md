# Role: Seksi Operasional

## 1. Identitas role

- **Kode role:** `seksi_operasional`
- **Nama tampilan:** Seksi Operasional
- **Tujuan role:** merencanakan, mengatur, memantau, mencatat, dan mengevaluasi kegiatan pengangkutan sampah serta memastikan kendala dan keluhan operasional ditindaklanjuti.
- **Karakter akses:** petugas operasional lapangan dengan cakupan terbatas pada wilayah tugas yang ditetapkan untuk akunnya.

Dokumen ini memisahkan kewenangan organisasi yang telah disepakati dari permission dan perilaku yang benar-benar tersedia pada kode saat ini. Ketetapan pada bagian 2–10 menjadi acuan kebutuhan role; bagian 11 mencatat implementasi aktual dan kesenjangannya.

## 2. Kewenangan yang telah disepakati

### 2.1 Cakupan wilayah

- Seksi Operasional hanya boleh melihat dan mengelola kegiatan pada wilayah tugas akunnya.
- Pembatasan berlaku untuk data warga yang diperlukan untuk pelayanan, jadwal, rute, penugasan petugas, realisasi, dokumentasi, kendala, keluhan operasional, serta laporan operasional.
- Seksi Operasional tidak boleh melihat atau mengelola data operasional wilayah lain.
- Akun wajib memiliki satu `wilayahId` aktif yang ditetapkan saat undangan atau diubah oleh Ketua melalui Manajemen Pengguna. Wilayah tugas membatasi akses pada pelanggan dan kegiatan yang terdaftar tepat pada wilayah tersebut. Jika wilayah tugas belum ditetapkan, akses operasional harus ditolak; kondisi tersebut tidak boleh dianggap sebagai izin mengakses seluruh wilayah.
- Pembatasan harus ditegakkan pada query, service, server action, endpoint, dan laporan di sisi server, bukan hanya dengan menyembunyikan data pada UI.

### 2.2 Pengelolaan jadwal pengangkutan

Seksi Operasional berwenang mengelola jadwal secara langsung tanpa meminta persetujuan Ketua untuk setiap perubahan rutin, dengan ketentuan seluruh perubahan tercatat.

Kewenangan:

- Membuat jadwal berdasarkan wilayah pelayanan.
- Menentukan tanggal, waktu, frekuensi, rute, kendaraan, dan petugas yang diperlukan.
- Mengubah atau menjadwalkan ulang kegiatan ketika ada kebutuhan operasional.
- Menunda atau membatalkan jadwal dengan alasan yang jelas.
- Menonaktifkan jadwal/rencana yang tidak lagi digunakan sesuai mekanisme aplikasi.
- Memantau jadwal yang belum dimulai, sedang berjalan, selesai, atau terkendala.
- Menginformasikan perubahan jadwal kepada petugas terkait.

Ketentuan pengendalian:

- Setiap jadwal harus terkait dengan wilayah dan mencatat waktu serta pelaksana perubahan.
- Perubahan atau pembatalan harus menyimpan alasan.
- Jadwal dan realisasi historis tidak boleh dihapus untuk menghilangkan riwayat kegiatan.
- Perubahan jadwal tidak boleh menimpa atau menghilangkan catatan realisasi yang sudah dibuat.

### 2.3 Pengelolaan rute

Seksi Operasional berwenang mengelola rute dalam wilayah tugasnya.

Kewenangan:

- Membuat rute dan memberikan kode serta nama rute.
- Menentukan wilayah yang dilayani rute.
- Mengatur titik dan urutan lokasi pengangkutan sesuai kemampuan modul.
- Mengubah informasi rute untuk kebutuhan operasional.
- Menonaktifkan rute yang tidak lagi digunakan tanpa menghapus riwayat penggunaannya.
- Mengevaluasi efektivitas rute dan mengusulkan perubahan cakupan wilayah kepada Ketua.

Batasan:

- Tidak boleh mengubah master wilayah atau batas administratif organisasi.
- Tidak boleh mengelola rute di luar wilayah tugas.
- Setiap perubahan rute harus dapat ditelusuri.

### 2.4 Penugasan petugas lapangan

Seksi Operasional boleh menentukan dan mengganti petugas lapangan secara langsung selama penugasan masih berada dalam wilayah tugasnya.

Kewenangan:

- Melihat daftar petugas lapangan yang relevan dengan wilayah tugas.
- Menetapkan petugas pada jadwal atau rute.
- Membagi tugas berdasarkan kebutuhan kegiatan.
- Mengganti petugas yang berhalangan dan menetapkan petugas pengganti.
- Memantau status dan riwayat penugasan.

Batasan:

- Penugasan tidak memberikan kewenangan untuk membuat akun pengguna aplikasi, mengubah role, atau mengubah permission.
- Tidak boleh menugaskan petugas untuk mengelola wilayah di luar cakupan kewenangannya.
- Perubahan penugasan harus tercatat.

### 2.5 Pemantauan dan konfirmasi realisasi

Pembagian tanggung jawab yang ditetapkan:

1. Petugas lapangan mencatat hasil pekerjaan/pengangkutan yang dilaksanakan.
2. Seksi Operasional memeriksa kelengkapan dan kesesuaian laporan.
3. Seksi Operasional mengonfirmasi realisasi jika laporan sesuai.
4. Jika laporan belum sesuai, Seksi Operasional meminta perbaikan atau klarifikasi dan mencatat tindak lanjutnya.

Informasi realisasi sekurang-kurangnya mencakup:

- Jadwal, tanggal, wilayah, dan rute.
- Petugas yang melaksanakan pekerjaan.
- Waktu pelaksanaan bila tersedia.
- Status dan hasil kegiatan.
- Lokasi yang berhasil atau tidak berhasil dilayani.
- Volume/jumlah sampah jika tersedia.
- Kendala dan catatan pelaksanaan.
- Dokumentasi foto jika diperlukan.

Konfirmasi realisasi harus mempertahankan identitas pencatat, pemeriksa, waktu pencatatan, waktu konfirmasi, dan riwayat perubahan. Catatan yang telah dikonfirmasi tidak boleh dihapus atau diubah tanpa jejak koreksi.

### 2.6 Penanganan kendala operasional

Seksi Operasional bertanggung jawab menerima, mencatat, mengoordinasikan, dan memantau penyelesaian kendala lapangan, antara lain:

- Kendaraan atau peralatan rusak/tidak tersedia.
- Petugas berhalangan atau tidak hadir.
- Jalan atau lokasi tidak dapat dilalui.
- Pengangkutan terlambat atau tidak terlaksana.
- Sampah tertinggal atau tidak berhasil diangkut.
- Kendala lain yang berdampak pada pelayanan.

Kewenangan:

- Membuat catatan kendala beserta lokasi/wilayah dan jadwal terkait.
- Menentukan tindak lanjut operasional dalam batas tugasnya.
- Mengatur ulang jadwal, rute, atau penugasan jika diperlukan.
- Memantau status kendala sampai selesai.
- Melaporkan masalah yang membutuhkan kebijakan atau sumber daya tambahan kepada Ketua.

### 2.7 Kendaraan dan peralatan

Seksi Operasional bertanggung jawab atas pencatatan dan pemantauan sarana operasional, termasuk:

- Data identitas dan jenis kendaraan/peralatan.
- Kondisi dan status ketersediaan.
- Penggunaan kendaraan/peralatan pada kegiatan.
- Kerusakan dan riwayat perawatan.
- Kebutuhan perbaikan atau penggantian.
- Status tindak lanjut perbaikan.

Seksi Operasional dapat mencatat kondisi, menonaktifkan sarana yang tidak layak digunakan sesuai prosedur, dan mengajukan kebutuhan perawatan. Seksi Operasional tidak berwenang menyetujui pengeluaran, mengelola kas, atau melakukan pembelian di luar prosedur persetujuan Ketua/Bendahara. Riwayat penggunaan, kerusakan, dan perawatan harus dipertahankan.

### 2.8 Penanganan keluhan warga

Seksi Operasional hanya boleh melihat dan memproses keluhan yang berkaitan dengan pengangkutan sampah dan kebersihan lingkungan, antara lain:

- Sampah tidak diangkut atau tertinggal.
- Pengangkutan terlambat atau tidak sesuai jadwal.
- Masalah rute atau lokasi pelayanan.
- Petugas tidak melaksanakan tugas.
- Masalah pelayanan kebersihan lingkungan yang termasuk tanggung jawab operasional.

Kewenangan:

- Melihat keluhan operasional di wilayah tugas.
- Memeriksa informasi dan riwayat keluhan.
- Menentukan atau mengoordinasikan petugas tindak lanjut.
- Memperbarui status dan catatan penanganan.
- Menyelesaikan keluhan setelah tindak lanjut sesuai prosedur.

Keluhan tagihan, pembayaran, tunggakan, dan setoran bukan kewenangan Seksi Operasional dan harus diteruskan kepada bagian yang berwenang. Keluhan umum di luar bidang operasional juga tidak boleh diproses oleh role ini.

### 2.9 Laporan operasional

Seksi Operasional dapat membaca dan menyusun laporan yang berkaitan dengan:

- Jadwal dan realisasi pengangkutan.
- Kegiatan berdasarkan wilayah dan rute.
- Penugasan dan aktivitas petugas.
- Kegiatan tertunda, dibatalkan, atau terkendala.
- Kendaraan dan peralatan.
- Keluhan operasional dan tindak lanjutnya.

Seksi Operasional tidak boleh mengubah atau mengelola laporan keuangan, pembayaran, setoran, maupun kas organisasi.

## 3. Alur kerja operasional

1. Seksi Operasional menyusun jadwal dan rute untuk wilayah tugas.
2. Seksi Operasional menetapkan kendaraan dan petugas yang diperlukan.
3. Petugas lapangan melaksanakan pengangkutan dan mencatat hasil kegiatan.
4. Seksi Operasional memeriksa laporan realisasi.
5. Jika laporan sesuai, Seksi Operasional mengonfirmasi realisasi; jika tidak, laporan dikembalikan untuk klarifikasi/perbaikan.
6. Kendala dicatat dan ditindaklanjuti; perubahan jadwal atau penugasan dilakukan bila diperlukan.
7. Keluhan operasional diproses sampai ada hasil tindak lanjut. Keluhan di luar bidangnya diteruskan ke bagian terkait.
8. Seksi Operasional menyusun laporan untuk Ketua dan kebutuhan organisasi.

## 4. Batas kewenangan

Seksi Operasional tidak berwenang untuk:

- Mengakses atau mengelola kegiatan di luar wilayah tugas.
- Mengubah data pribadi atau data administrasi warga.
- Mengelola data master wilayah atau kategori organisasi.
- Mengubah tarif, membuat tagihan, mencatat atau membatalkan pembayaran.
- Melihat atau memproses keluhan tagihan/pembayaran sebagai penanggung jawab.
- Mengajukan atau memverifikasi setoran, mengelola kas, atau menutup periode keuangan.
- Menyetujui pengeluaran atau pembelian kendaraan/peralatan.
- Mengelola akun pengguna, role, permission, atau pengaturan organisasi.
- Mengelola kegiatan penyuluhan sebagai penanggung jawab.
- Menghapus riwayat jadwal, penugasan, realisasi, kendala, dokumentasi, atau perawatan untuk menghilangkan jejak.

## 5. Ringkasan cakupan modul yang ditetapkan

| Modul                                 | Kewenangan role                                                                   |
| ------------------------------------- | --------------------------------------------------------------------------------- |
| Dashboard                             | Membaca ringkasan operasional wilayah tugas                                       |
| Data warga/pelanggan                  | Membaca data yang diperlukan untuk pelayanan di wilayah tugas; tidak mengubah     |
| Wilayah dan kategori                  | Membaca seperlunya; tidak mengelola master                                        |
| Tarif, tagihan, pembayaran, tunggakan | Tidak memiliki kewenangan operasional                                             |
| Setoran dan kas                       | Tidak memiliki kewenangan                                                         |
| Jadwal pengangkutan                   | Membuat, membaca, mengubah, menjadwalkan ulang, dan menonaktifkan sesuai prosedur |
| Rute                                  | Membuat, membaca, mengubah, dan menonaktifkan dalam wilayah tugas                 |
| Penugasan petugas                     | Menetapkan dan mengganti petugas dalam wilayah tugas                              |
| Realisasi                             | Memeriksa dan mengonfirmasi laporan realisasi petugas                             |
| Dokumentasi                           | Melihat dan mengelola dokumentasi kegiatan sesuai kewenangan                      |
| Kendala                               | Membuat, membaca, menindaklanjuti, dan memantau kendala                           |
| Kendaraan/peralatan                   | Mencatat dan memantau kondisi, penggunaan, kerusakan, serta perawatan             |
| Keluhan                               | Hanya memproses keluhan pengangkutan dan kebersihan lingkungan                    |
| Laporan                               | Membaca dan menyusun laporan operasional                                          |
| Pengguna dan pengaturan               | Tidak memiliki kewenangan                                                         |
| Audit                                 | Tidak memiliki akses khusus; aktivitas role tetap harus tercatat oleh sistem      |

Tabel ini adalah ketetapan kewenangan bisnis, bukan pernyataan bahwa seluruh fungsi dan pembatasan sudah tersedia pada implementasi saat ini.

## 6. Koordinasi dengan role lain

| Role             | Hubungan kerja                                                                                                         |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Ketua            | Menerima arahan, melaporkan hasil, dan meminta keputusan untuk kebijakan atau kebutuhan di luar kewenangan operasional |
| Sekretaris       | Koordinasi administrasi dan dokumentasi organisasi                                                                     |
| Bendahara        | Mengajukan kebutuhan anggaran/perbaikan; persetujuan dan pencatatan pengeluaran mengikuti kewenangan Bendahara/Ketua   |
| Seksi Iuran      | Koordinasi informasi pelayanan dan wilayah warga; tidak berbagi kewenangan penagihan                                   |
| Seksi Penyuluhan | Koordinasi kegiatan edukasi dan kebersihan lingkungan                                                                  |
| Petugas lapangan | Menerima jadwal, rute, dan penugasan; mencatat serta melaporkan hasil kegiatan                                         |

## 7. Permission eksplisit saat ini

Berdasarkan `ROLE_PERMISSIONS` pada repository saat dokumentasi diperiksa, role ini memiliki 5 permission:

| Permission          | Fungsi                                             |
| ------------------- | -------------------------------------------------- |
| `dashboard.baca`    | Membaca dashboard                                  |
| `pelanggan.baca`    | Membaca data pelanggan                             |
| `operasional.tulis` | Mengakses dan menjalankan fungsi modul operasional |
| `keluhan.operasional.proses` | Membaca dan memproses keluhan pengangkutan/kebersihan di wilayah tugas |
| `laporan.baca`      | Membaca laporan                                    |

Permission `keluhan.operasional.proses` sudah dipisahkan dari kewenangan kategori keluhan lain dan dibatasi bersama wilayah tugas pada server. Permission operasional lain masih terkonsolidasi pada `operasional.tulis`; pemisahan pencatatan dan konfirmasi realisasi tetap memerlukan model aktor lapangan.

## 8. Menu sidebar aktual

Menu yang tercatat untuk role ini pada implementasi saat dokumentasi diperiksa:

- Dashboard
- Pelanggan
- Wilayah (lihat saja)
- Kategori (lihat saja)
- Keluhan
- Pengangkutan
- Laporan

Tampilan menu bukan pengganti pemeriksaan otorisasi pada halaman dan backend. Setiap tindakan tetap harus divalidasi di sisi server.

## 9. Cakupan wilayah pada implementasi saat ini

- Helper `getUserWilayahId` dan `getWilayahFilter` mengambil `wilayahId` akun untuk Seksi Operasional.
- Halaman Pengangkutan menolak akses Seksi Operasional jika `wilayahId` belum ditetapkan.
- Data rute, petugas lapangan, jadwal, dan kendala pada query operasional difilter berdasarkan wilayah yang diberikan.
- Pembuatan rute, kendaraan, dan petugas mewajibkan wilayah aktif; server action memvalidasi bahwa Seksi Operasional hanya menggunakan wilayah tugas akunnya.
- Layanan keluhan membatasi daftar, detail, dan pemrosesan berdasarkan wilayah pelanggan serta kategori yang diizinkan.
- Rute, kendaraan, dan petugas lapangan kini difilter berdasarkan wilayah tugas. Pembuatan ketiganya mewajibkan wilayah; Ketua dapat menetapkan wilayah untuk data lama. Jadwal memeriksa bahwa rute, kendaraan, petugas, dan jadwal berada pada wilayah yang sama.
- Keluhan kini memiliki kategori tersimpan dan server membatasi Seksi Operasional pada kategori pengangkutan/kebersihan serta wilayah tugasnya.

Karena itu, jangan menganggap seluruh data dan tindakan telah sepenuhnya terisolasi per wilayah hanya berdasarkan adanya helper wilayah atau filter pada halaman.

## 10. Kesenjangan kewenangan yang perlu diselaraskan

Ketetapan role di bagian 2–6 lebih rinci daripada permission dan workflow aktual. Hal-hal berikut perlu ditinjau pada perubahan kode terpisah:

1. **Realisasi oleh petugas lapangan:** rancangan menetapkan petugas mencatat hasil dan Seksi Operasional memeriksa/mengonfirmasi. Implementasi halaman saat ini menyediakan form realisasi pada modul yang diakses dengan `operasional.tulis`; pemisahan pencatat dan pemeriksa belum dibuktikan sebagai workflow terpisah.
2. **Klasifikasi keluhan:** sudah diterapkan melalui kategori `pengangkutan_kebersihan` dan permission `keluhan.operasional.proses`; akses detail dan pemrosesan memeriksa kategori serta wilayah pada server.
3. **Cakupan aset operasional:** rute, kendaraan, dan petugas memiliki pemeriksaan wilayah. Kendaraan lama yang belum memiliki wilayah harus dipetakan oleh Ketua melalui migrasi `0032` dan halaman Pengangkutan sebelum dapat digunakan.
4. **Cakupan perubahan aset:** penempatan wilayah untuk rute, kendaraan, dan petugas hanya dapat diubah oleh Ketua; penonaktifan oleh Seksi Operasional juga memeriksa wilayah pada server.
5. **Kendali perubahan historis:** jadwal, penugasan, realisasi, kendala, dokumentasi, dan catatan perawatan harus memiliki jejak perubahan dan tidak dapat dihapus untuk menghilangkan riwayat.
6. **Laporan:** `laporan.baca` hanya menunjukkan permission baca; kemampuan menyusun/mengelola laporan operasional sesuai ketetapan perlu diperiksa dari implementasi.

Dokumen ini tidak menyatakan bahwa kesenjangan tersebut sudah diperbaiki. Penyesuaian permission, query, service, server action, UI, dan pengujian akses harus dilakukan melalui pekerjaan implementasi terpisah.

## 11. Sumber implementasi

- `src/lib/domain/index.ts` — `ROLE_PERMISSIONS[UserRole.SEKSI_OPERASIONAL]` dan definisi permission.
- `src/server/auth/page-access.ts` — `getUserWilayahId`, `getWilayahFilter`, dan helper petugas lapangan.
- `src/app/(dashboard)/pengangkutan/page.tsx` — guard halaman dan pemuatan data operasional.
- `src/server/services/operasional.ts` — query dan operasi rute, kendaraan, petugas, jadwal, serta kendala.
- `src/server/services/operasional-dokumentasi.ts` — dokumentasi operasional.
- `src/server/actions/operasional.ts` — tindakan server modul operasional.
- `src/server/services/keluhan.ts` dan `src/server/actions/keluhan.ts` — pembatasan wilayah dan pemrosesan keluhan.

Setiap perubahan implementasi role harus memperbarui matriks permission, guard halaman, server action/service, UI, pengujian akses, dan dokumentasi role terkait.
