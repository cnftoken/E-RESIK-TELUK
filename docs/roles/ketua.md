# Role: Ketua

## 1. Identitas dan kedudukan

- **Kode role:** `ketua`
- **Nama tampilan:** Ketua
- **Kedudukan rancangan:** pemegang otoritas tertinggi dalam aplikasi E-RESIK TELUK.
- **Cakupan kewenangan:** seluruh organisasi, seluruh wilayah, dan seluruh modul.
- **Prinsip:** Ketua memiliki kewenangan administratif untuk menjalankan pekerjaan seluruh seksi. Ketua tidak harus meminta persetujuan role lain untuk menjalankan kewenangan administratifnya sendiri.

Ketua bertanggung jawab memimpin, mengelola, mengendalikan, dan mengawasi seluruh aktivitas organisasi. Pembagian tugas antar-seksi tetap menjadi pembagian tanggung jawab utama, bukan pembatasan terhadap kewenangan Ketua. Ketua memperoleh permission `keuangan.detail.baca` untuk membaca seluruh rincian pengeluaran secara read-only. Permission mutasi `keuangan.tulis` tetap hanya diberikan kepada Bendahara.

## 2. Enam kewenangan utama yang disepakati

| No. | Kewenangan                                   | Ruang lingkup                                                                                                                                                                             |
| --- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Mengelola seluruh pengguna**               | Mengundang pengurus, menetapkan role saat undangan, mengaktifkan/menonaktifkan akun, mencabut sesi login, mengatur penempatan wilayah petugas, serta mengelola akses berdasarkan matriks role. |
| 2   | **Mengelola seluruh data organisasi**        | Melihat, menambah, mengubah, dan mengelola data warga/pelanggan, wilayah, kategori, serta administrasi organisasi.                                                                        |
| 3   | **Mengelola seluruh keuangan**               | Melihat, mencatat, memverifikasi, mengoreksi, dan mengelola pembayaran, setoran, kas, serta laporan keuangan sesuai prosedur.                                                             |
| 4   | **Mengelola seluruh kegiatan operasional**   | Membuat dan mengubah rute serta jadwal pengangkutan, menetapkan petugas, mencatat realisasi, dan menangani kendala operasional.                                                           |
| 5   | **Mengelola seluruh pelayanan dan kegiatan** | Menangani keluhan warga, mengelola kegiatan penyuluhan, memantau tindak lanjut, dan mengendalikan pelayanan organisasi.                                                                   |
| 6   | **Mengawasi dan mengendalikan organisasi**   | Mengakses seluruh laporan, memantau aktivitas pengurus, melakukan evaluasi, mengambil keputusan, dan membaca audit aktivitas.                                                             |

## 3. Matriks kewenangan yang dituju

Ketua dapat mengaktifkan, menangguhkan, dan mengubah status layanan pelanggan melalui detail pelanggan. Aktivasi wajib menetapkan tanggal mulai layanan dan tanggal mulai penagihan; keduanya tercatat dalam audit.

Matriks berikut mendeskripsikan kewenangan target Ketua berdasarkan kesepakatan. Istilah "akses penuh" tetap berarti seluruh tindakan yang disediakan modul dan diizinkan oleh aturan bisnis, bukan mengabaikan validasi atau kontrol integritas data.

| Modul                 | Kewenangan Ketua                                                                                                                                                                                                                              |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard             | Melihat ringkasan seluruh organisasi dan seluruh wilayah.                                                                                                                                                                                     |
| Data Warga/Pelanggan  | Melihat, menambah, mengubah, mengaktifkan, dan menonaktifkan data.                                                                                                                                                                            |
| Pengguna              | Melihat, mengundang, menetapkan role saat undangan, mengaktifkan/menonaktifkan akun, mengatur penempatan wilayah petugas, serta mengelola akses berdasarkan matriks role.                                                                     |
| Wilayah               | Melihat, menambah, mengubah, dan menonaktifkan wilayah.                                                                                                                                                                                       |
| Kategori              | Melihat, menambah, mengubah, dan menonaktifkan kategori.                                                                                                                                                                                      |
| Tarif                 | Melihat, mengelola usulan, serta menyetujui atau menolak perubahan tarif sesuai alur.                                                                                                                                                         |
| Tagihan               | Melihat, membuat/generate, menerbitkan, serta menyetujui atau menolak permohonan pembatalan tagihan.                                                                                                                                                         |
| Pembayaran            | Melihat, mencatat, dan memproses transaksi sesuai prosedur; menyetujui atau menolak permohonan pembatalan yang diajukan pihak lain.                                                                                                           |
| Tunggakan             | Melihat, memulai, dan mengawasi tindak lanjut tunggakan serta membatalkan tunggakan dengan alasan yang diaudit.                                                                                                                                                        |
| Setoran               | Melihat, mengajukan, memverifikasi, dan mengoreksi setoran sesuai prosedur.                                                                                                                                                                   |
| Kas                   | Melihat dan mengawasi buku kas serta membuka kembali periode sesuai kewenangan. Pencatatan pengeluaran rutin dan penutupan periode tetap dilakukan Bendahara; persetujuan pengeluaran khusus menunggu definisi dan ambang nominal organisasi. |
| Operasional           | Mengelola rute, petugas, jadwal, realisasi pengangkutan, dokumentasi, dan kendala operasional.                                                                                                                                                |
| Keluhan               | Mengawasi seluruh kategori, mengklasifikasi/meneruskan keluhan salah kategori, memproses, dan menyelesaikan tiket yang dibuat warga.                                                                                                                                                                      |
| Penyuluhan            | Mengelola program, jadwal, kegiatan, peserta, dan dokumentasi penyuluhan.                                                                                                                                                                     |
| Laporan               | Melihat dan mengekspor seluruh laporan organisasi.                                                                                                                                                                                            |
| Audit Aktivitas       | Melihat seluruh riwayat aktivitas organisasi dan pengurus.                                                                                                                                                                                    |
| Pengaturan Organisasi | Mengakses dan mengubah pengaturan organisasi yang tersedia bagi Ketua.                                                                                                                                                                        |

## 4. Cakupan lintas wilayah dan pengambilalihan tugas

- Ketua memiliki cakupan akses seluruh wilayah dan tidak dibatasi oleh penempatan wilayah kerja.
- Ketua menetapkan dan dapat mengubah wilayah tugas Seksi Iuran maupun Seksi Operasional melalui Manajemen Pengguna. Perubahan cakupan langsung memengaruhi data pelanggan yang dapat diakses petugas dan wajib tercatat pada audit log.
- Ketua dapat menjalankan tindakan administratif yang tersedia pada seluruh modul, termasuk tindakan yang menjadi pekerjaan rutin Sekretaris, Bendahara, Seksi Iuran, Seksi Operasional, dan Seksi Penyuluhan.
- Ketua dapat mengambil alih penanganan administratif atau menyelesaikan masalah lintas seksi.
- Aktivitas pengambilalihan tetap dilakukan atas identitas akun Ketua sendiri dan harus tercatat; sistem tidak boleh menyamarkan Ketua sebagai petugas lain.

## 5. Pengendalian pengeluaran dan alur keuangan sederhana

- Bendahara mencatat pengeluaran rutin secara langsung selama sesuai anggaran; tidak diperlukan persetujuan Ketua untuk setiap transaksi rutin.
- Pengeluaran khusus di atas ambang nominal yang ditetapkan organisasi harus diajukan kepada Ketua dan hanya dapat direalisasikan setelah disetujui.
- Definisi pengeluaran khusus dan ambang nominal masih **Perlu keputusan bisnis**.
- Seksi Iuran mencatat pembayaran warga; Bendahara memeriksa rekap melalui setoran, bukan menyetujui pembayaran satu per satu.
- Bendahara mengonfirmasi setoran yang cocok atau mencatat selisih. Tidak ada approval berlapis untuk setoran rutin yang cocok.
- Bendahara mengusulkan tarif dan Ketua menyetujui/menolak. Pembatalan pembayaran juga tetap memerlukan persetujuan Ketua.

## 6. Pengamanan dan integritas data

Kewenangan penuh tidak menghilangkan kontrol integritas dan pencatatan. Ketentuan berikut tetap berlaku:

1. Audit log tidak boleh diubah atau dihapus melalui fungsi aplikasi.
2. Riwayat transaksi keuangan tidak boleh dihilangkan.
3. Transaksi yang telah diverifikasi atau diposting tidak boleh diedit secara langsung apabila perubahan akan merusak jejak historis; gunakan mekanisme pembatalan, reversal, atau penyesuaian yang disediakan.
4. Tindakan sensitif harus mencatat pelaku, waktu, objek yang diubah, nilai sebelum dan sesudah perubahan, serta alasan perubahan apabila relevan.
5. Data historis yang diperlukan untuk pelaporan dan pertanggungjawaban harus tetap tersedia.
6. Validasi bisnis, batasan status, dan konsistensi relasi data tetap berlaku bagi Ketua.

## 7. Menu yang dituju untuk Ketua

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
12. Operasional
13. Keluhan
14. Penyuluhan
15. Laporan
16. Audit Aktivitas
17. Pengaturan Organisasi

Menu aktual dapat berubah mengikuti struktur navigasi aplikasi, tetapi tidak boleh menjadi pembatas tersembunyi terhadap kewenangan Ketua yang telah disepakati.

## 8. Status implementasi saat ini

**Penting: bagian ini membedakan kewenangan yang telah diberikan pada lapisan permission dari fitur modul yang masih mengikuti kesiapan implementasi masing-masing.** Matriks permission Ketua sudah diselaraskan dengan kewenangan pada bagian 2–7. Setiap modul tetap harus mempertahankan validasi bisnis, audit, batas status, dan kontrol integritas datanya.

Matriks permission Ketua pada implementasi sekarang diselaraskan dengan kewenangan target pada bagian 2–7. Ketua memperoleh permission lintas modul dan lintas wilayah, tetapi tetap tunduk pada validasi status, transaksi, audit, dan segregation of duties yang ditetapkan modul. Permission eksplisit Ketua adalah:

| Permission                 | Fungsi                                                                                                                        |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `dashboard.baca`           | Membaca dashboard.                                                                                                            |
| `keuangan.detail.baca`      | Membaca rincian pengeluaran pada `/keuangan` tanpa hak mutasi.                                                                |
| `pelanggan.baca`           | Membaca data pelanggan.                                                                                                       |
| `pelanggan.ubah`           | Mengubah dan mengelola data pelanggan sesuai service.                                                                         |
| `tarif.baca`               | Membaca tarif.                                                                                                                |
| `tarif.usul`               | Membuat dan mengajukan usulan tarif; Ketua tetap tidak dapat menyetujui atau menolak usulan yang dibuat oleh akunnya sendiri. |
| `tarif.setujui`            | Menyetujui atau menolak usulan tarif sesuai alur.                                                                             |
| `tagihan.baca`             | Membaca tagihan.                                                                                                              |
| `tagihan.generate`         | Membuat/generate tagihan sesuai periode dan validasi.                                                                         |
| `tagihan.terbitkan`        | Menerbitkan tagihan.                                                                                                          |
| `tagihan.setujui_batal`    | Menyetujui atau menolak permohonan pembatalan tagihan dari Seksi Iuran.                                                      |
| `pembayaran.baca`          | Membaca pembayaran.                                                                                                           |
| `pembayaran.catat`         | Mencatat pembayaran yang diterima sesuai validasi modul.                                                                      |
| `tunggakan.baca`           | Membaca tunggakan.                                                                                                            |
| `tunggakan.proses`          | Memulai dan mengawasi tindak lanjut penagihan lintas wilayah.                                                                |
| `tunggakan.batalkan`       | Membatalkan tunggakan sesuai aturan ledger.                                                                                   |
| `setoran.baca`             | Membaca daftar dan detail setoran lintas wilayah.                                                                               |
| `setoran.ajukan`           | Mengajukan setoran bila diperlukan untuk pengambilalihan tugas.                                                               |
| `setoran.verifikasi`       | Memverifikasi setoran yang diajukan pengguna lain; tidak dapat memverifikasi setoran sendiri.                                 |
| `kas.baca`                 | Membaca buku kas.                                                                                                             |
| `wilayah.kelola`           | Mengelola wilayah dan kategori.                                                                                               |
| `periode.buka`             | Membuka kembali periode/buku kas sesuai aturan.                                                                               |
| `operasional.tulis`        | Mengelola rute, jadwal, penugasan, realisasi, dokumentasi, dan kendala operasional lintas wilayah.                            |
| `penyuluhan.tulis`         | Mengelola kegiatan, peserta, kehadiran, dan dokumentasi penyuluhan.                                                           |
| `keluhan.proses`           | Memproses keluhan sesuai kategori dan alur modul.                                                                             |
| `pengumuman.tulis`         | Membuat dan mengelola pengumuman.                                                                                             |
| `pengguna.kelola`          | Mengelola pengguna dan undangan sesuai aturan yang berlaku.                                                                   |
| `pengaturan.ubah`          | Mengubah pengaturan sistem.                                                                                                   |
| `laporan.baca`             | Membaca laporan.                                                                                                              |
| `audit.baca`               | Membaca audit log.                                                                                                            |
| `audit.ekspor`             | Mengekspor audit log ke CSV.                                                                                                  |
| `pembayaran.setujui_batal` | Menyetujui pembatalan pembayaran.                                                                                             |

Persetujuan tarif juga menerapkan pemisahan pengusul dan pemberi keputusan: Ketua dapat mengusulkan tarif saat mengambil alih tugas, tetapi hanya Ketua lain yang dapat menyetujui atau menolak usulan tersebut. Nama pengusul ditampilkan pada daftar dan detail tarif serta disimpan pada kolom `diusulkanOleh`.

Total permission Ketua: **35**. Ketua tidak diberi `pembayaran.ajukan_batal`: permohonan pembatalan dibuat oleh pihak yang mengajukan, sedangkan Ketua menjadi approver melalui `pembayaran.setujui_batal`. Ketua juga tidak dapat mengonfirmasi setoran yang diajukannya sendiri.

Batas spesifikasi yang masih berlaku:

- Role akun ditetapkan saat undangan dan tidak dapat diedit bebas dari daftar pengguna (`docs/specifications/pengguna/index.md` bagian 6). Perubahan role akun aktif belum tersedia; pengangkatan dan penetapan role pengurus dilakukan melalui undangan baru sesuai kebijakan organisasi.
- Permission diberikan berdasarkan matriks role, bukan permission kustom per akun. Pengaturan permission individual belum menjadi fitur spesifikasi.
- Pencatatan pengeluaran rutin dan penutupan periode tetap menjadi kewenangan Bendahara; persetujuan pengeluaran khusus oleh Ketua belum dapat diaktifkan sampai definisi pengeluaran khusus dan nilai ambang diputuskan organisasi.


## 9. Kesepakatan tambahan

- Dashboard Ketua menggunakan ringkasan lintas bidang dan antrean pengawasan/persetujuan.
- Ketua memiliki akses baca terperinci ke `/keuangan`, termasuk tanggal, kategori, penerima, nominal, nomor bukti, keterangan, dan pencatat. Akses ini read-only; pencatatan tetap khusus Bendahara.
- Pengeluaran di bawah Rp100.000 dapat dicatat langsung oleh Bendahara. Pengeluaran tepat Rp100.000 atau lebih wajib disetujui Ketua sebelum direalisasikan.
- Laporan keuangan bulanan diajukan Bendahara dan disahkan Ketua sebelum menjadi laporan resmi. Laporan yang disahkan dikunci; koreksi dilakukan melalui revisi berversi.
- Ketua memutus permohonan pembatalan tagihan yang diajukan Seksi Iuran; tagihan yang sudah dibayar tidak dapat dibatalkan melalui mekanisme ini.
- Penyesuaian saldo dari selisih rekonsiliasi harus diajukan Bendahara dengan alasan dan bukti, lalu disetujui Ketua sebelum jurnal koreksi diposting.
- Perpindahan wilayah, penggabungan pelanggan ganda, dan penonaktifan pelanggan memerlukan persetujuan Ketua. Perubahan kontak/alamat rutin dapat dilakukan petugas berwenang dan diaudit.
- Pengaju tidak dapat menyetujui pengajuannya sendiri. Setiap keputusan harus mencatat aktor, waktu, alasan, dan status.

**Status:** akses baca rincian pengeluaran Ketua telah diaktifkan secara read-only. Workflow laporan dan rekonsiliasi sudah tersedia untuk pengesahan laporan; rekonsiliasi, perubahan pelanggan, dan workflow koreksi laporan resmi masih memerlukan pengembangan lanjutan.


## Persetujuan pengeluaran (aktif)

Ketua memiliki `persetujuan.baca` dan `pengeluaran.setujui`. Menu `/persetujuan` menampilkan pengajuan pengeluaran Bendahara dengan nominal minimal Rp100.000. Ketua dapat menyetujui atau menolak; penolakan wajib disertai alasan. Pengaju tidak dapat memutus pengajuannya sendiri. Saat disetujui, server mengunci pengajuan dan buku kas, memeriksa ulang status periode serta kecukupan saldo, lalu membuat jurnal kas dan detail pengeluaran dalam transaksi database yang sama. Pengajuan yang ditolak tidak membuat jurnal. Semua keputusan dicatat pada audit log.


## Pengesahan laporan keuangan bulanan (aktif)

Ketua mengesahkan snapshot laporan keuangan bulanan melalui menu Persetujuan. Sebelum disahkan, sistem memeriksa buku kas masih berstatus ditutup dan seluruh total serta waktu penutupan masih sama dengan snapshot. Keputusan disimpan dalam riwayat persetujuan dan audit log.


## Pengesahan laporan keuangan bulanan (aktif)

Ketua mengesahkan snapshot laporan keuangan bulanan melalui menu Persetujuan. Sebelum disahkan, sistem memeriksa buku kas masih berstatus ditutup dan seluruh total serta waktu penutupan masih sama dengan snapshot. Keputusan disimpan dalam riwayat persetujuan dan audit log.


## Persetujuan pembatalan tagihan (aktif)

Ketua memutus permohonan pembatalan tagihan melalui menu `/persetujuan`. Ketua tidak membatalkan tagihan secara langsung dari halaman tagihan. Sebelum menyetujui, sistem memeriksa kembali bahwa tagihan masih terbit, belum memiliki pembayaran, dan identitas/periode/nominal masih cocok dengan snapshot permohonan. Pembatalan mempertahankan histori tagihan dan mencatat alasan serta aktor pada audit log.
