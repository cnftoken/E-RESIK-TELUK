# Role: Sekretaris

## 1. Identitas dan kedudukan

- **Kode role:** `sekretaris`
- **Nama tampilan:** Sekretaris
- **Kedudukan rancangan:** pemegang kendali administrasi organisasi.
- **Cakupan kewenangan:** seluruh organisasi, seluruh wilayah, dan administrasi lintas seksi.
- **Prinsip:** Sekretaris memiliki kewenangan langsung untuk menjalankan dan mengendalikan urusan administrasi sesuai batas role ini. Pekerjaan administratif tidak harus selalu dimintakan persetujuan Ketua.

Sekretaris bertanggung jawab memastikan data, pengguna, dokumen, dokumentasi kegiatan, dan laporan organisasi tercatat dengan lengkap, akurat, tertib, serta dapat ditelusuri. Sekretaris bekerja lintas wilayah dan lintas seksi, tetapi tidak mengambil alih tanggung jawab transaksi keuangan atau keputusan teknis yang menjadi kewenangan seksi terkait.

## 2. Kewenangan utama yang disepakati

| No. | Kewenangan                            | Ruang lingkup                                                                                                                                                                                           |
| --- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Mengelola pengguna**                | Mengelola akun dalam delegasi Sekretaris; undangan pengurus hanya untuk Seksi Iuran, Operasional, dan Penyuluhan. Ketua mengelola seluruh akun. |
| 2   | **Mengelola seluruh data warga**      | Menambah, melihat, mengubah, memperbarui, dan mengelola data warga, termasuk NIK, nomor telepon, alamat, wilayah, serta status keanggotaan.                                                             |
| 3   | **Mengelola administrasi organisasi** | Mengelola identitas dan informasi administrasi organisasi, surat-menyurat, pengumuman, arsip, serta dokumen organisasi.                                                                                 |
| 4   | **Mengelola dokumentasi kegiatan**    | Membuat, mengubah, mengelompokkan, dan mengarsipkan dokumentasi rapat serta kegiatan seluruh seksi dan wilayah.                                                                                         |
| 5   | **Mengakses laporan organisasi**     | Membaca dan mengekspor laporan yang tersedia sesuai permission modul sumber; tidak mengubah data sumber atau definisi laporan. |
| 6   | **Mengakses administrasi keuangan**   | Membaca informasi pembayaran, tagihan, tunggakan, setoran, kas, dan laporan keuangan untuk kebutuhan administrasi. Tidak melakukan mutasi atau pengesahan transaksi.                                    |

## 3. Matriks kewenangan yang dituju

Matriks berikut mendeskripsikan kewenangan target Sekretaris berdasarkan kesepakatan. "Penuh" berarti seluruh tindakan administratif yang disediakan modul dan sesuai aturan bisnis, bukan mengabaikan validasi atau kontrol integritas data.

| Modul                 | Kewenangan Sekretaris                                                                                                                                                                                            |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard             | Melihat ringkasan organisasi dan seluruh wilayah.                                                                                                                                                                |
| Data Warga/Pelanggan  | Melihat, menambah, mengubah, memperbarui, dan mengelola seluruh data warga.                                                                                                                                      |
| Pengguna              | Mengelola akun dalam delegasi Sekretaris; undangan hanya untuk Seksi Iuran, Operasional, dan Penyuluhan. Tidak mengelola Ketua/Pelindung atau assignment wilayah.                                                                                               |
| Wilayah               | Melihat, menambah, mengubah, dan mengelola data wilayah.                                                                                                                                                         |
| Kategori              | Melihat, menambah, mengubah, dan mengelola kategori.                                                                                                                                                             |
| Tarif                 | Melihat informasi tarif; tidak mengusulkan, menetapkan, atau menyetujui perubahan tarif.                                                                                                                         |
| Tagihan               | Melihat tagihan; tidak membuat, menerbitkan, membatalkan, atau mengubah transaksi tagihan.                                                                                                                       |
| Pembayaran            | Melihat data pembayaran; tidak mencatat, mengubah, memverifikasi, membatalkan, atau menyetujui pembatalan pembayaran.                                                                                            |
| Tunggakan             | Melihat dan memantau data tunggakan.                                                                                                                                                                             |
| Setoran               | Melihat data setoran; tidak mengajukan, mencatat, mengubah, atau memverifikasi setoran.                                                                                                                          |
| Kas                   | Melihat posisi kas dan laporan kas; tidak mencatat atau mengubah transaksi kas.                                                                                                                                  |
| Operasional           | Tidak memiliki akses langsung ke modul pengangkutan; koordinasi dan permintaan dokumen dilakukan melalui Seksi Operasional.                                                                        |
| Keluhan               | Memproses keluhan umum/administrasi; tidak menangani kategori tagihan/pembayaran atau pengangkutan/kebersihan.                                                                                                                                        |
| Pengumuman            | Membuat, menerbitkan, dan mengarsipkan semua jenis pengumuman sesuai kebutuhan administrasi organisasi. |
| Penyuluhan            | Tidak memiliki akses pengelolaan kegiatan; dapat membaca laporan yang diizinkan oleh permission sumber.                                                                                                                                          |
| Laporan               | Membaca/mengekspor laporan yang diizinkan oleh permission modul sumber; tidak mengelola atau mengubah data laporan. |
| Audit Aktivitas       | Tidak memiliki akses ke halaman audit; spesifikasi membatasi `audit.baca` kepada Ketua dan Pelindung.                                                                                                            |
| Pengaturan Organisasi | Mengubah identitas kelurahan, alamat/kontak, kop surat, dan penanda tangan; tidak mengubah konfigurasi keuangan.                                                                                                 |

## 4. Batas khusus pengelolaan pengguna

Sekretaris mengelola akun sesuai delegasi teknis yang diberikan. Pada implementasi saat ini cakupannya adalah akun Warga dan tiga role seksi:

- **Ketua:** Sekretaris tidak boleh mengubah data role/hak akses maupun menonaktifkan akun Ketua.
- **Pelindung:** Sekretaris tidak boleh mengubah data role/hak akses maupun menonaktifkan akun Pelindung.

Sekretaris hanya dapat mengaktifkan/menonaktifkan akun Warga dan role seksi yang didelegasikan, serta mencabut sesi login akun dalam delegasinya. Setiap pencabutan sesi dicatat pada audit log. Role akun ditetapkan saat undangan dan tidak dapat diubah bebas dari daftar; perubahan wilayah hanya dapat dilakukan Ketua.

Untuk undangan Seksi Iuran dan Seksi Operasional, Sekretaris wajib memilih wilayah tugas awal dari wilayah aktif. Setelah akun dibuat, perubahan atau pemindahan wilayah tugas hanya dapat dilakukan oleh Ketua melalui Manajemen Pengguna.

## 5. Batas kewenangan keuangan dan teknis

### Keuangan

Sekretaris hanya memiliki akses baca untuk administrasi keuangan. Sekretaris tidak menjadi bagian dari alur pemeriksaan setoran, pencatatan pengeluaran, atau persetujuan pengeluaran. Sekretaris tidak berwenang:

1. Mencatat atau mengubah pembayaran.
2. Memverifikasi pembayaran atau setoran.
3. Mengajukan atau menyetujui pembatalan transaksi pembayaran.
4. Mencatat atau mengoreksi transaksi kas.
5. Membuat, mengubah, atau mengesahkan transaksi setoran.
6. Menetapkan atau menyetujui tarif.
7. Membuka atau menutup periode keuangan.

### Operasional dan keputusan teknis

Sekretaris dapat mengelola administrasi, dokumentasi, dan pelaporan kegiatan lintas seksi. Namun, Sekretaris tidak otomatis menjadi pelaksana atau pengambil keputusan teknis untuk pekerjaan pengangkutan maupun tugas teknis seksi lainnya.

## 6. Prinsip pelaksanaan dan akuntabilitas

1. **Mandiri secara administratif:** Sekretaris dapat menjalankan kewenangan administratifnya tanpa meminta persetujuan Ketua untuk setiap tindakan yang memang menjadi hak Sekretaris.
2. **Lintas wilayah:** kewenangan administrasi berlaku untuk seluruh wilayah organisasi, tidak terbatas pada satu wilayah kerja.
3. **Lintas seksi:** Sekretaris dapat meminta dan mengumpulkan dokumen serta laporan dari seluruh seksi, memeriksa kelengkapannya, dan mengelola arsip organisasi.
4. **Pemisahan tugas:** akses baca keuangan tidak memberikan kewenangan mutasi, verifikasi, atau persetujuan transaksi.
5. **Pengaturan terbatas:** Sekretaris hanya dapat mengubah identitas organisasi, kop surat, dan penanda tangan; konfigurasi tagihan, denda, rekening, serta ambang persetujuan keuangan tidak dapat diubah.
6. **Akuntabilitas:** perubahan data dan tindakan penting harus tercatat berdasarkan identitas pelaku, waktu, objek, serta perubahan yang dilakukan.
7. **Integritas riwayat:** dokumen dan riwayat transaksi penting tidak boleh dihapus untuk menghilangkan jejak aktivitas. Koreksi data/transaksi harus mengikuti mekanisme yang menjaga riwayat.

## 7. Menu yang dituju untuk Sekretaris

1. Dashboard
2. Data Warga
3. Pengguna
4. Wilayah
5. Kategori
6. Tarif
7. Tagihan
8. Pembayaran
9. Tunggakan
10. Setoran
11. Kas
12. Keluhan
13. Pengumuman
14. Laporan
15. Pengaturan Organisasi

Sekretaris memiliki `setoran.baca` dan `kas.baca` untuk administrasi keuangan tanpa kewenangan mutasi atau verifikasi; laporan setoran tetap memerlukan `setoran.ajukan` atau `setoran.verifikasi`. Keluhan dibatasi pada kategori umum/administrasi melalui `keluhan.umum.proses`. Sekretaris tidak memiliki `audit.baca`; akses audit hanya untuk Ketua dan Pelindung.
