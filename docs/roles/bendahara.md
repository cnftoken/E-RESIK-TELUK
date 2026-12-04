# Role: Bendahara

## 1. Identitas role

- **Kode role:** `bendahara`
- **Nama tampilan:** Bendahara
- **Tujuan:** menjaga pembukuan penerimaan dan pengeluaran organisasi tetap akurat, sederhana, dan dapat dipertanggungjawabkan.
- **Cakupan:** seluruh wilayah organisasi.
- **Prinsip kerja:** Bendahara memeriksa rekap, mengonfirmasi setoran, mencatat pengeluaran, mengelola buku kas, mengusulkan tarif, dan menyusun laporan. Bendahara tidak perlu menyetujui pembayaran warga satu per satu atau meminta persetujuan Ketua untuk setiap pengeluaran rutin.

## 2. Alur kerja utama

### A. Pembayaran warga

1. Seksi Iuran menerima uang dari warga dan langsung mencatat pembayaran pada sistem.
2. Pembayaran langsung tercermin pada tagihan/riwayat pembayaran dan kuitansi.
3. Bendahara melihat rekap pembayaran untuk pemantauan dan rekonsiliasi.
4. Bendahara tidak memvalidasi pembayaran pelanggan terhadap tagihan, tidak menerima pembayaran dari pelanggan sebagai proses rutin, dan tidak melakukan approval per transaksi. Validasi pembayaran pelanggan merupakan tanggung jawab Seksi Iuran. Tugas Bendahara adalah memvalidasi setoran melalui pencocokan rekap pembayaran yang sudah dicatat Seksi Iuran dengan uang fisik yang diserahkan petugas.

### B. Setoran Seksi Iuran

1. Seksi Iuran mengajukan setoran setiap hari atau setelah sesi penagihan selesai.
2. Pengajuan memuat pembayaran yang belum disetor dan nominal uang fisik yang diserahkan.
3. Sistem menghitung total pembayaran dari catatan transaksi; nominal sistem tidak boleh ditentukan oleh client.
4. Bendahara mencocokkan rekap pembayaran dengan uang yang diterima.
5. Jika cocok, Bendahara mengonfirmasi setoran.
6. Jika berbeda, Bendahara mencatat nominal aktual, selisih, dan keterangan untuk tindak lanjut.

Tidak ada approval berlapis untuk setoran yang sudah cocok. Bendahara tidak boleh mengubah transaksi pembayaran asal atau mengonfirmasi setoran yang diajukannya sendiri.

### C. Pengeluaran dan buku kas

- Bendahara mencatat pengeluaran rutin secara langsung dengan mengisi tanggal, kategori, nominal, dan keterangan.
- Pengeluaran rutin dapat langsung dibukukan selama sesuai anggaran dan batas kewenangan organisasi.
- Pengeluaran khusus yang melampaui ambang nominal wajib diajukan kepada Ketua dan baru boleh direalisasikan setelah disetujui.
- Kategori pengeluaran, definisi pengeluaran khusus, dan ambang nominal persetujuan Ketua masih **Perlu keputusan bisnis**.
- Penerimaan pembayaran warga dan setoran tidak boleh dicatat ulang sebagai pemasukan manual yang menduplikasi transaksi sumber.
- Koreksi transaksi dilakukan melalui jurnal pembalik/penyesuaian, bukan menghapus atau menimpa riwayat.
- Modul **Keuangan** di route `/keuangan` hanya dapat dibuka Bendahara. Modul ini mencatat pengeluaran operasional, gaji bulanan per penerima, honor, dan pengeluaran lainnya.
- Setiap pengeluaran harus terhubung ke buku kas pada periode tanggal transaksi yang masih draft atau dibuka kembali. Sistem menolak pencatatan jika saldo kas yang dapat direkonsiliasi tidak mencukupi.
- Pembayaran gaji dicatat per penerima; satu penerima hanya boleh memiliki satu catatan gaji per periode. Pencatatan tidak mengirim uang secara otomatis.
- Pengeluaran disimpan sebagai transaksi keluar pada buku kas dan dicatat pada audit log dalam satu transaksi database. Riwayat yang sudah tercatat tidak dapat dihapus atau ditimpa.

### D. Tarif

1. Bendahara membuat usulan tarif atau perubahan tarif beserta nominal, kategori, masa berlaku, dan alasan.
2. Ketua menyetujui atau menolak usulan.
3. Tarif yang disetujui berlaku otomatis untuk tagihan baru sesuai tanggal efektif.
4. Tarif yang sudah dipakai tagihan tidak boleh mengubah nilai tagihan historis.

Tidak ada tahapan review tambahan untuk usulan tarif.

### E. Pembatalan pembayaran

- Bendahara dapat mengajukan pembatalan disertai alasan.
- Ketua menyetujui atau menolak permohonan.
- Setelah disetujui, transaksi dibalik melalui mekanisme reversal yang tercatat.
- Transaksi asal, alokasi, pelaku, waktu, alasan, dan persetujuan tetap tersimpan.

### F. Penutupan periode

Bendahara memeriksa rekap pembayaran, setoran, pengeluaran, dan saldo sebelum menutup periode. Setoran yang masih berselisih atau tertunda harus tetap terlihat dengan status dan alasan; item tersebut tidak boleh disembunyikan. Tidak diperlukan tahapan persetujuan tambahan untuk penutupan rutin, kecuali pembukaan kembali periode mengikuti kewenangan khusus yang ditetapkan organisasi.

## 3. Kewenangan Bendahara

| Modul          | Kewenangan                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------- |
| Dashboard      | Melihat ringkasan keuangan, setoran yang perlu diperiksa, selisih, dan saldo                                  |
| Data pelanggan | Membaca seperlunya untuk rekonsiliasi                                                                         |
| Tarif          | Membuat dan mengajukan usulan; tidak menyetujui                                                               |
| Tagihan        | Memantau tagihan dan hasil penerbitan                                                                         |
| Pembayaran     | Membaca rekap/detail untuk rekonsiliasi; tidak memvalidasi atau menyetujui pembayaran pelanggan satu per satu |
| Tunggakan      | Memantau rekap tunggakan                                                                                      |
| Setoran        | Memeriksa rekap, mengonfirmasi setoran cocok, mencatat selisih                                                |
| Kas            | Mengelola buku kas dan menutup periode                                                                        |
| Keuangan       | Mencatat pengeluaran operasional, gaji/honor per penerima, dan pengeluaran lainnya                            |
| Laporan        | Menyusun dan membaca laporan keuangan                                                                         |
| Audit          | Tidak memiliki akses ke halaman audit; aktivitas Bendahara tetap dicatat oleh sistem.                          |

## 4. Batas kewenangan

Bendahara tidak berwenang untuk:

1. Mengelola akun pengguna, role, atau hak akses.
2. Mengubah data pelanggan, wilayah, atau kategori master.
3. Menyetujui tarif yang diusulkan sendiri atau usulan tarif lainnya.
4. Menyetujui pembatalan pembayaran.
5. Menghapus atau mengubah transaksi final tanpa mekanisme reversal/penyesuaian.
6. Mengonfirmasi setoran yang diajukan sendiri.
7. Mengelola kegiatan teknis operasional atau penyuluhan.
8. Merealisasikan pengeluaran khusus di atas ambang persetujuan tanpa persetujuan Ketua.
9. Membuat pemasukan kas manual yang menduplikasi pembayaran atau setoran yang sudah tercatat.

## 5. Pembagian tanggung jawab lintas role

| Aktivitas                                                                | Penanggung jawab           |
| ------------------------------------------------------------------------ | -------------------------- |
| Menerima dan mencatat pembayaran warga                                   | Seksi Iuran                |
| Memvalidasi pembayaran pelanggan terhadap tagihan dan uang yang diterima | Seksi Iuran                |
| Memvalidasi setoran dengan mencocokkan rekap dan uang fisik              | Bendahara                  |
| Mengajukan setoran                                                       | Seksi Iuran                |
| Mengonfirmasi setoran cocok / mencatat selisih                           | Bendahara                  |
| Mencatat pengeluaran rutin sesuai anggaran                               | Bendahara                  |
| Menyetujui pengeluaran khusus di atas ambang                             | Ketua                      |
| Mengusulkan tarif                                                        | Bendahara                  |
| Menyetujui/menolak tarif                                                 | Ketua                      |
| Mengajukan pembatalan pembayaran                                         | Bendahara atau Seksi Iuran |
| Menyetujui/menolak pembatalan pembayaran                                 | Ketua                      |
| Menutup periode setelah rekonsiliasi                                     | Bendahara                  |

## 6. Prinsip akuntabilitas

- Semua pembayaran dicatat oleh petugas penerima uang saat transaksi terjadi.
- Setoran diajukan setelah sesi penagihan atau setiap hari.
- Seksi Iuran bertanggung jawab memvalidasi pembayaran pelanggan terhadap tagihan dan memastikan uang benar-benar diterima sebelum pencatatan.
- Bendahara bertanggung jawab memvalidasi setoran dengan mencocokkan rekap pembayaran yang sudah tercatat dengan uang fisik melalui satu alur setoran sederhana.
- Setoran cocok cukup dikonfirmasi satu kali oleh Bendahara.
- Pengeluaran rutin dalam anggaran dicatat langsung; hanya pengeluaran khusus di atas ambang yang memerlukan persetujuan Ketua.
- Semua mutasi keuangan mencatat aktor, waktu, nominal, referensi, dan keterangan.
- Transaksi yang sudah tercatat tidak boleh dihapus diam-diam.
- Selisih dan item tertunda harus terlihat sampai diselesaikan.
- Riwayat transaksi dan audit tetap tersedia setelah periode ditutup.

## 7. Menu yang dituju

- Dashboard
- Pelanggan (baca)
- Wilayah (baca)
- Kategori (baca)
- Tarif
- Tagihan
- Pembayaran (rekap/baca)
- Tunggakan
- Setoran
- Kas
- Keuangan (khusus Bendahara)
- Laporan

Menu hanya mengatur navigasi. Seluruh akses data dan mutasi wajib diperiksa kembali di server.

## 8. Permission implementasi saat ini

Permission Bendahara pada matriks kode:

| Permission                 | Fungsi                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------- |
| `dashboard.baca`           | Membaca dashboard                                                                     |
| `pelanggan.baca`           | Membaca data pelanggan untuk rekonsiliasi                                             |
| `tarif.baca`               | Membaca tarif                                                                         |
| `pembayaran.baca`          | Membaca rekap/detail pembayaran; bukan mencatat atau memvalidasi pembayaran pelanggan |
| `tagihan.baca`             | Membaca tagihan                                                                       |
| `tunggakan.baca`           | Membaca tunggakan                                                                     |
| `tarif.usul`               | Mengusulkan tarif                                                                     |
| `pembayaran.ajukan_batal`  | Mengajukan pembatalan pembayaran; keputusan tetap pada Ketua                          |
| `setoran.baca`             | Membaca daftar dan detail setoran.                                                        |
| `setoran.verifikasi`       | Memvalidasi dan mengonfirmasi setoran atau mencatat selisih                           |
| `kas.tulis`                | Mencatat transaksi/pengelolaan buku kas                                               |
| `kas.baca`                 | Membaca buku kas                                                                      |
| `keuangan.baca`            | Membuka dashboard dan riwayat pengeluaran internal (khusus Bendahara)                 |
| `keuangan.tulis`           | Mencatat pengeluaran operasional, gaji/honor, dan pengeluaran lainnya                 |
| `periode.tutup`            | Menutup periode/buku kas                                                              |
| `pengaturan.keuangan.ubah` | Mengubah jatuh tempo, denda, rekening, dan ambang persetujuan keuangan                |
| `laporan.baca`             | Membaca laporan                                                                       |

Total: **17 permission**. Bendahara tidak memiliki `audit.baca` atau `audit.ekspor`, sesuai spesifikasi audit yang membatasi akses halaman audit kepada Ketua dan Pelindung. Bendahara juga tidak memiliki `pembayaran.catat`, `pembayaran.setujui_batal`, `tagihan.terbitkan`, maupun `tunggakan.batalkan`. Pencatatan pembayaran berada pada Seksi Iuran; persetujuan pembatalan pembayaran, penerbitan tagihan, dan pembatalan tunggakan merupakan kewenangan Ketua.

## 9. Sumber implementasi

- `src/lib/domain/index.ts` — definisi permission dan matriks role.
- `src/server/actions/setoran.ts`, `pembayaran.ts`, dan modul kas — operasi transaksi keuangan.
- `src/components/layout/DashboardLayout.tsx` — navigasi.

Permission `keuangan.baca` dan `keuangan.tulis` untuk operasional modul tetap diberikan kepada Bendahara. Ketua memiliki permission terpisah `keuangan.detail.baca` yang hanya membuka tampilan baca rincian pengeluaran; seluruh server action mutasi tetap mensyaratkan role Bendahara dan `keuangan.tulis`.

Implementasi modul Keuangan berada di `src/app/(dashboard)/keuangan`, `src/server/actions/keuangan.ts`, dan tabel `pengeluaran_keuangan` yang terhubung ke jurnal buku kas.


## 10. Kesepakatan tambahan

- Dashboard Bendahara berfokus pada saldo, pemasukan/pengeluaran, setoran, rekonsiliasi, dan laporan periode.
- Pengeluaran di bawah Rp100.000 dapat direalisasikan tanpa approval. Pengeluaran Rp100.000 atau lebih harus diajukan ke Ketua dan tidak boleh masuk jurnal sebagai realisasi sebelum disetujui.
- Bendahara menyusun dan mengajukan laporan keuangan bulanan; pengesahan hanya dilakukan Ketua.
- Buku kas akan dipisahkan berdasarkan akun penyimpanan dana: Kas Tunai, Rekening Bank, dan Dompet Digital. Transfer antar-akun merupakan mutasi internal, bukan pemasukan/pengeluaran organisasi.
- Rekonsiliasi dilakukan per akun. Selisih diajukan dengan alasan dan bukti; Bendahara tidak mengubah saldo langsung. Penyesuaian hanya diposting setelah persetujuan Ketua.
- Bendahara mengelola kategori pemasukan/pengeluaran melalui master kategori keuangan tersendiri, terpisah dari `/kategori` (kategori pelanggan). Kategori yang sudah digunakan tidak dihapus, hanya dinonaktifkan.

**Status:** akses baca rincian pengeluaran oleh Ketua sudah tersedia. Approval pengeluaran sudah aktif. Akun kas multi-sumber, transfer antar-akun, approval rekonsiliasi, pengesahan laporan, dan master kategori keuangan belum aktif.


## Pengajuan pengeluaran berambang (aktif)

Bendahara dapat langsung mencatat pengeluaran di bawah Rp100.000. Pengeluaran Rp100.000 atau lebih disimpan sebagai permintaan persetujuan dan belum mengubah saldo/buku kas. Realisasi baru dibuat ketika Ketua menyetujui. Penolakan menyimpan alasan dan tidak menghasilkan jurnal.


Dashboard Bendahara juga menampilkan riwayat 20 pengajuan pengeluaran terakhir milik akun sendiri, termasuk nominal, status, waktu keputusan, dan alasan Ketua. Data pengajuan Bendahara lain tidak ikut ditampilkan.


## Pengajuan pengesahan laporan bulanan (aktif)

Bendahara dapat mengajukan laporan melalui `/laporan` setelah buku kas ditutup. Snapshot mencakup saldo awal, total pemasukan, total pengeluaran, saldo akhir, jumlah transaksi pengeluaran, dan waktu penutupan. Satu periode hanya memiliki satu pengajuan aktif/disahkan; laporan yang ditolak hanya dapat diajukan kembali setelah buku kas dibuka kembali, dikoreksi, lalu ditutup ulang.


## Pengajuan pengesahan laporan bulanan (aktif)

Bendahara dapat mengajukan laporan melalui `/laporan` setelah buku kas ditutup. Snapshot mencakup saldo awal, total pemasukan, total pengeluaran, saldo akhir, jumlah transaksi pengeluaran, dan waktu penutupan. Satu periode hanya memiliki satu pengajuan aktif/disahkan; laporan yang ditolak hanya dapat diajukan kembali setelah buku kas dibuka kembali, dikoreksi, lalu ditutup ulang.
