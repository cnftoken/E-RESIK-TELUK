# Role: Seksi Iuran

## 1. Identitas role

- **Kode role:** `seksi_iuran`
- **Nama tampilan:** Seksi Iuran
- **Tujuan role:** melaksanakan penagihan iuran/retribusi kepada warga, mencatat pembayaran yang diterima, memantau tunggakan, menangani keluhan terkait tagihan/pembayaran, dan menyetorkan uang hasil penagihan.
- **Karakter akses:** petugas lapangan dengan cakupan terbatas pada wilayah tugas yang ditetapkan untuk akunnya.

## 2. Permission eksplisit saat ini

| Permission                 | Fungsi                                                              |
| -------------------------- | ------------------------------------------------------------------- |
| `dashboard.baca`           | Membaca dashboard.                                                  |
| `pelanggan.baca`           | Membaca data pelanggan.                                             |
| `tarif.baca`               | Membaca tarif.                                                      |
| `pembayaran.baca`          | Membaca pembayaran.                                                 |
| `tagihan.baca`             | Membaca tagihan.                                                    |
| `tunggakan.baca`           | Membaca tunggakan.                                                  |
| `tunggakan.proses`         | Memulai penagihan dan mencatat riwayat tindak lanjut di wilayah tugas. |
| `tagihan.generate`         | Membuat/generate tagihan.                                           |
| `pembayaran.catat`         | Memvalidasi dan mencatat pembayaran pelanggan.                     |
| `pembayaran.ajukan_batal`  | Mengajukan pembatalan pembayaran kepada Ketua.                     |
| `setoran.baca`             | Membaca daftar dan detail setoran milik sendiri.                    |
| `setoran.ajukan`           | Mengajukan setoran.                                                 |
| `keluhan.iuran.proses`     | Membaca dan memproses keluhan tagihan/pembayaran di wilayah tugas.  |
| `laporan.baca`             | Membaca laporan.                                                    |

Total: 14 permission yang tercantum pada matriks role saat ini. Keluhan dibatasi pada kategori tagihan/pembayaran dan wilayah tugas melalui query, service, dan server action. Pencatatan pembayaran rutin dilakukan Seksi Iuran tanpa approval Bendahara per pembayaran.

## 3. Tugas dan kewenangan yang ditetapkan

Seksi Iuran melihat status layanan dan tanggal mulai penagihan sebagai dasar penagihan. Seksi Iuran tidak mengaktifkan layanan atau mengubah tanggal mulai penagihan; kewenangan aktivasi berada pada Ketua/Sekretaris melalui permission pengelolaan pelanggan.

### 3.1 Penagihan dan tagihan

- Melakukan penagihan kepada warga di wilayah tugasnya berdasarkan tagihan dan tarif yang berlaku.
- Melihat tagihan warga di wilayah tugasnya.
- Menjalankan proses generate tagihan sesuai periode dan prosedur yang berlaku.
- Tidak berwenang mengubah nominal atau ketentuan tarif.
- Tidak berwenang mengusulkan, menetapkan, menyetujui, atau menerbitkan keputusan tarif.
- Generate tagihan bukan kewenangan untuk mengubah tarif atau mengambil keputusan kebijakan tarif.

### 3.2 Pencatatan pembayaran

- Mencatat pembayaran yang benar-benar diterima dari warga pada saat uang diterima.
- Memvalidasi pembayaran pelanggan sebelum pencatatan: memastikan pelanggan dan tagihan/periode benar, memeriksa sisa tagihan serta nominal yang diterima, dan memastikan uang benar-benar sudah diterima.
- Setelah validasi tersebut, mencatat informasi transaksi secara akurat; pembayaran langsung tercatat pada tagihan/riwayat dan kuitansi tanpa menunggu pemeriksaan atau persetujuan Bendahara.
- Informasi pembayaran tercermin pada invoice di dashboard pelanggan.
- Bukti pembayaran tambahan tidak diwajibkan untuk pencatatan rutin karena riwayat/informasi pembayaran tersedia pada invoice dashboard pelanggan.
- Tidak boleh menghapus atau mengubah riwayat transaksi secara sepihak.

### 3.3 Pembatalan atau koreksi pembayaran

- Dapat mengajukan permohonan pembatalan pembayaran disertai alasan dan informasi transaksi yang benar.
- Tidak boleh membatalkan pembayaran sendiri.
- Pembatalan hanya dapat dilakukan setelah persetujuan Ketua sesuai prosedur dan harus mempertahankan jejak transaksi asal, alasan, pemohon, pemberi persetujuan, serta waktu tindakan.
- Jika terdapat kesalahan pencatatan, Seksi Iuran mengajukan koreksi melalui prosedur yang ditetapkan; tidak melakukan pengubahan sepihak terhadap transaksi yang sudah tercatat/terverifikasi.

### 3.4 Tunggakan dan keluhan

- Melihat tunggakan warga di wilayah tugasnya.
- Memulai penagihan serta mencatat tanggal, hasil komunikasi/kunjungan, catatan, dan petugas pada riwayat tindak lanjut yang tidak menghapus catatan sebelumnya.
- Hanya boleh melihat dan memproses keluhan yang berkaitan langsung dengan tagihan atau pembayaran.
- Tidak berwenang melihat atau menangani keluhan umum warga maupun keluhan operasional di luar urusan tagihan/pembayaran.
- Keluhan yang berada di luar kewenangannya diteruskan kepada role atau bagian yang berwenang.

### 3.5 Setoran

- Mengajukan satu setoran atas pembayaran yang telah dikumpulkan kepada Bendahara setiap hari atau setelah sesi penagihan selesai.
- Mencantumkan nominal uang fisik yang diserahkan; total catatan pembayaran dihitung otomatis oleh sistem.
- Bendahara memvalidasi setoran dengan mencocokkan rekap pembayaran yang sudah dicatat dengan uang fisik; Bendahara mengonfirmasi setoran jika cocok atau mencatat selisih jika berbeda. Ini bukan validasi ulang atau persetujuan pembayaran pelanggan satu per satu.
- Tidak berwenang memverifikasi setoran sendiri atau mencatat/mengelola kas organisasi di luar alur yang diberikan.

## 4. Cakupan wilayah

- Seksi Iuran hanya boleh mengakses data warga, tagihan, pembayaran, tunggakan, dan keluhan terkait iuran/pembayaran yang berada di wilayah tugas akunnya.
- Seksi Iuran tidak boleh melihat atau memproses data dari wilayah lain.
- Akun Seksi Iuran wajib memiliki satu wilayah tugas aktif yang ditetapkan saat undangan atau diubah oleh Ketua melalui Manajemen Pengguna. Wilayah tugas membatasi akses pada pelanggan yang terdaftar tepat pada wilayah tersebut. Akun tanpa wilayah tugas tidak boleh memperoleh akses lintas wilayah sebagai fallback.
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
3. Seksi Iuran memvalidasi pembayaran terhadap tagihan dan memastikan uang diterima, lalu langsung mencatat pembayaran; tidak menunggu approval Bendahara.
4. Jika ada keberatan terkait tagihan/pembayaran, Seksi Iuran memproses keluhan tersebut dalam batas kewenangannya. Keluhan lain diteruskan ke bagian terkait.
5. Setelah sesi penagihan atau pada akhir hari, Seksi Iuran mengajukan setoran yang merangkum pembayaran belum disetor.
6. Bendahara mencocokkan rekap pembayaran dengan uang fisik, lalu mengonfirmasi setoran yang cocok atau mencatat selisih untuk ditindaklanjuti. Tidak ada approval berlapis untuk setoran yang cocok.
7. Jika pembayaran perlu dibatalkan, Seksi Iuran mengajukan permohonan dengan alasan; Ketua memberikan persetujuan. Pembalikan dilakukan melalui alur tercatat dan Seksi Iuran tidak membatalkan sendiri.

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


## Pengajuan pembatalan tagihan (aktif)

Seksi Iuran dapat mengajukan pembatalan tagihan terbit yang belum dibayar, hanya untuk pelanggan di wilayah tugas akun tersebut. Alasan minimal 5 karakter wajib diisi. Pengajuan tidak mengubah tagihan sampai Ketua menyetujui. Pengajuan aktif yang sama tidak dapat dikirim berulang.


Permission tambahan Seksi Iuran: `tagihan.ajukan_batal` — mengajukan pembatalan tagihan terbit yang belum dibayar dalam wilayah tugas. Seksi Iuran tidak dapat menyetujui atau membatalkan tagihan langsung.
