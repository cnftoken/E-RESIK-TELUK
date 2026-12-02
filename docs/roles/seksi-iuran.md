# Role: Seksi Iuran

## 1. Identitas role

- **Kode role:** `seksi_iuran`
- **Nama tampilan:** Seksi Iuran
- **Tujuan role:** melaksanakan penagihan iuran/retribusi kepada warga, mencatat pembayaran yang diterima, memantau tunggakan, menangani keluhan terkait tagihan/pembayaran, dan menyetorkan uang hasil penagihan.
- **Karakter akses:** petugas lapangan dengan cakupan terbatas pada wilayah tugas yang ditetapkan untuk akunnya.

## 2. Permission eksplisit saat ini

| Permission         | Fungsi                    |
| ------------------ | ------------------------- |
| `dashboard.baca`   | Membaca dashboard.        |
| `pelanggan.baca`   | Membaca data pelanggan.   |
| `tarif.baca`       | Membaca tarif.            |
| `pembayaran.baca`  | Membaca pembayaran.       |
| `tagihan.baca`     | Membaca tagihan.          |
| `tunggakan.baca`   | Membaca tunggakan.        |
| `tagihan.generate` | Membuat/generate tagihan. |
| `pembayaran.catat` | Mencatat pembayaran.      |
| `setoran.ajukan`   | Mengajukan setoran.       |
| `keluhan.proses`   | Memproses keluhan.        |
| `laporan.baca`     | Membaca laporan.          |

Total: 11 permission yang tercantum pada matriks role saat ini. Permission eksplisit tidak dengan sendirinya menjamin pembatasan data per wilayah atau jenis keluhan; pembatasan tersebut harus ditegakkan pada query, service, dan server action.

## 3. Tugas dan kewenangan yang ditetapkan

### 3.1 Penagihan dan tagihan

- Melakukan penagihan kepada warga di wilayah tugasnya berdasarkan tagihan dan tarif yang berlaku.
- Melihat tagihan warga di wilayah tugasnya.
- Menjalankan proses generate tagihan sesuai periode dan prosedur yang berlaku.
- Tidak berwenang mengubah nominal atau ketentuan tarif.
- Tidak berwenang mengusulkan, menetapkan, menyetujui, atau menerbitkan keputusan tarif.
- Generate tagihan bukan kewenangan untuk mengubah tarif atau mengambil keputusan kebijakan tarif.

### 3.2 Pencatatan pembayaran

- Mencatat pembayaran yang benar-benar diterima dari warga.
- Memastikan nominal pembayaran sesuai dengan tagihan dan mencatat informasi transaksi secara akurat.
- Informasi pembayaran tercermin pada invoice di dashboard pelanggan.
- Bukti pembayaran tambahan tidak diwajibkan untuk pencatatan rutin karena riwayat/informasi pembayaran tersedia pada invoice dashboard pelanggan.
- Tidak boleh menghapus atau mengubah riwayat transaksi secara sepihak.

### 3.3 Pembatalan atau koreksi pembayaran

- Dapat mengajukan permohonan pembatalan pembayaran disertai alasan dan informasi transaksi yang benar.
- Tidak boleh membatalkan pembayaran sendiri.
- Pembatalan hanya dapat dilakukan setelah persetujuan Ketua sesuai prosedur dan harus mempertahankan jejak transaksi asal, alasan, pemohon, pemberi persetujuan, serta waktu tindakan.
- Jika terdapat kesalahan pencatatan, Seksi Iuran mengajukan koreksi melalui prosedur yang ditetapkan; tidak melakukan pengubahan sepihak terhadap transaksi yang sudah tercatat/terverifikasi.

### 3.4 Tunggakan dan keluhan

- Melihat dan menindaklanjuti tunggakan warga di wilayah tugasnya.
- Hanya boleh melihat dan memproses keluhan yang berkaitan langsung dengan tagihan atau pembayaran.
- Tidak berwenang melihat atau menangani keluhan umum warga maupun keluhan operasional di luar urusan tagihan/pembayaran.
- Keluhan yang berada di luar kewenangannya diteruskan kepada role atau bagian yang berwenang.

### 3.5 Setoran

- Mengajukan setoran atas pembayaran yang telah dikumpulkan kepada Bendahara untuk diverifikasi.
- Setoran dilakukan setiap hari atau setiap selesai kegiatan penagihan, agar uang organisasi tidak terlalu lama berada di tangan petugas.
- Mencocokkan jumlah uang yang disetorkan dengan catatan pembayaran yang menjadi dasar setoran.
- Tidak berwenang memverifikasi setoran sendiri atau mencatat/mengelola kas organisasi di luar alur yang diberikan.

## 4. Cakupan wilayah

- Seksi Iuran hanya boleh mengakses data warga, tagihan, pembayaran, tunggakan, dan keluhan terkait iuran/pembayaran yang berada di wilayah tugas akunnya.
- Seksi Iuran tidak boleh melihat atau memproses data dari wilayah lain.
- Akun Seksi Iuran wajib memiliki wilayah tugas yang valid. Akun tanpa wilayah tugas tidak boleh memperoleh akses lintas wilayah sebagai fallback.
- Pembatasan wilayah wajib ditegakkan di sisi server pada seluruh query, service, server action, endpoint, dan laporan yang menyajikan data warga atau transaksi. Menyembunyikan data hanya pada UI tidak cukup.

## 5. Batasan kewenangan

Seksi Iuran tidak berwenang untuk:

- Mengubah data warga, wilayah, kategori, atau data master organisasi.
- Mengubah tarif atau menetapkan/menerbitkan keputusan tarif.
- Menerbitkan atau membatalkan tagihan.
- Membatalkan pembayaran sendiri atau menyetujui permohonan pembatalan pembayaran.
- Memverifikasi setoran yang diajukannya sendiri.
- Mengelola kas, pengeluaran, atau menutup/membuka periode keuangan.
- Mengakses data warga/transaksi di luar wilayah tugas.
- Melihat atau memproses keluhan yang tidak berkaitan dengan tagihan/pembayaran.
- Mengelola pengguna, role, pengaturan organisasi, audit log, kegiatan operasional pengangkutan, atau kegiatan penyuluhan.

## 6. Alur kerja dan koordinasi

1. Seksi Iuran melihat daftar warga dan tagihan di wilayah tugasnya.
2. Seksi Iuran menjalankan generate tagihan sesuai periode yang berlaku tanpa mengubah tarif.
3. Seksi Iuran melakukan penagihan dan mencatat pembayaran yang diterima.
4. Jika ada keberatan terkait tagihan/pembayaran, Seksi Iuran memproses keluhan tersebut dalam batas kewenangannya. Keluhan lain diteruskan ke bagian terkait.
5. Seksi Iuran mengajukan setoran setiap hari atau setelah sesi/kegiatan penagihan selesai.
6. Bendahara memeriksa dan memverifikasi setoran serta melakukan rekonsiliasi pembukuan.
7. Jika pembayaran perlu dibatalkan, Seksi Iuran mengajukan permohonan; Ketua memberikan persetujuan sesuai prosedur. Seksi Iuran tidak melakukan pembatalan sendiri.

## 7. Menu sidebar aktual

Menu yang tercantum untuk role ini pada implementasi saat dokumentasi diperiksa:

- Dashboard
- Pelanggan
- Wilayah (lihat saja)
- Kategori (lihat saja)
- Tarif
- Tagihan
- Pembayaran
- Tunggakan
- Setoran
- Keluhan
- Laporan

Tampilan menu bukan pengganti pemeriksaan otorisasi pada halaman dan backend. Setiap menu dan tindakan tetap harus mengikuti permission serta cakupan wilayah.

## 8. Catatan kesenjangan implementasi

Ketentuan pada bagian tugas, kewenangan, dan cakupan wilayah di atas merupakan ketetapan desain role. Matriks permission saat ini mencantumkan 11 permission pada Bagian 2, tetapi keberadaan permission tersebut belum membuktikan bahwa semua batasan yang ditetapkan sudah ditegakkan secara menyeluruh.

Hal-hal berikut wajib dipastikan pada implementasi:

- Seluruh pembacaan dan tindakan Seksi Iuran dibatasi ke wilayah tugas akun; akun tanpa `wilayahId` harus ditolak atau tidak mendapatkan data warga.
- Generate tagihan tidak membuka kemampuan mengubah tarif atau menerbitkan keputusan tarif.
- Permohonan pembatalan pembayaran hanya membuat permintaan untuk ditinjau Ketua; role ini tidak boleh mengeksekusi pembatalan.
- Bukti pembayaran tambahan tidak diwajibkan pada alur pencatatan rutin; informasi pembayaran tersedia pada invoice dashboard pelanggan.
- Pengajuan setoran tersedia setelah kegiatan penagihan dan dapat dilakukan harian; verifikasi tetap menjadi kewenangan Bendahara.
- Daftar, detail, pencarian, perubahan status, dan pemrosesan keluhan untuk Seksi Iuran harus dibatasi hanya pada keluhan terkait tagihan/pembayaran serta wilayah tugasnya.
- Laporan yang dapat dibaca Seksi Iuran tidak boleh memuat data lintas wilayah.

Jika perilaku kode belum memenuhi ketentuan tersebut, dokumentasi ini menyatakan kewenangan yang ditetapkan dan kesenjangan implementasinya; jangan menganggap pembatasan sudah aktif sebelum pemeriksaan dan perubahan kode serta pengujian dilakukan.

## 9. Sumber implementasi

- `src/lib/domain/index.ts` — `ROLE_PERMISSIONS[UserRole.SEKSI_IURAN]`.
- `src/server/auth/page-access.ts` — helper akses halaman dan filter wilayah.
- `src/server/actions/tagihan.ts` — tindakan tagihan.
- `src/server/actions/pembayaran.ts` — pencatatan dan tindakan pembayaran.
- `src/server/actions/setoran.ts` — pengajuan setoran.
- `src/server/actions/keluhan.ts` — pemrosesan keluhan.
