# Spesifikasi Halaman: Setoran Petugas

## 1. Identitas

- **Nama:** Setoran Petugas
- **Route utama:** `/setoran`
- **Modul:** setoran
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Merekonsiliasi pembayaran yang dikumpulkan petugas dengan uang yang diserahkan ke Bendahara.

## 3. Aktor dan hak akses

Seksi Iuran mengajukan setoran atas pembayaran yang telah divalidasi terhadap tagihan, diterima, dan dicatat oleh petugas. Ketua dapat mengambil alih pengajuan setoran hanya atas pembayaran yang dicatat oleh akun Ketua sendiri. Bendahara memvalidasi setoran—bukan memvalidasi ulang pembayaran pelanggan—dengan mencocokkan rekap transaksi di sistem terhadap uang fisik yang diserahkan, lalu mengonfirmasi atau mencatat selisih. Ketua juga dapat memverifikasi setoran yang diajukan akun lain sebagai eskalasi, tetapi tidak dapat memverifikasi setoran sendiri. Pelindung, Sekretaris, Bendahara, Ketua, dan Seksi Iuran memiliki akses baca sesuai permission masing-masing; akses baca tidak memberikan hak mengajukan atau memverifikasi. Sekretaris hanya membaca dan tidak melakukan mutasi transaksi.

## 4. Ringkasan tampilan dan data

Daftar: nomor setoran, petugas, tanggal/periode, jumlah transaksi, total sistem, jumlah fisik, selisih, status. Detail memuat transaksi yang disertakan dan verifikasi.

## 5. Pencarian, filter, dan navigasi data

Cari nomor/petugas; filter tanggal, status, petugas; sorting; pagination. Petugas hanya melihat setoran sendiri/wilayahnya.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Seksi Iuran: buat dan ajukan setoran, lihat status dan histori. Ketua: dapat mengajukan setoran atas pembayaran yang dicatat sendiri serta menangani verifikasi eskalasi setoran pihak lain; pengaju tetap tidak boleh menjadi pemeriksa setoran yang sama. Bendahara: lihat daftar setoran masuk, buka detail rekap pembayaran yang sudah dicatat Seksi Iuran, cocokkan total sistem dengan uang fisik, konfirmasi setoran yang cocok, atau catat selisih beserta keterangan. Tindakan ini adalah validasi setoran, bukan approval pembayaran pelanggan. Tidak ada persetujuan berlapis untuk setoran yang cocok.

## 7. Formulir dan validasi

Form: tanggal setoran, pembayaran terpilih, jumlah fisik diserahkan, catatan selisih/alasan. Total sistem dihitung server dari pembayaran terpilih; tidak menerima total hasil hitung client sebagai kebenaran. Pembayaran harus aktif, belum terikat setoran lain, dan dimiliki cakupan petugas.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Alur sederhana: (1) Seksi Iuran mencatat pembayaran saat menerima uang; (2) setelah sesi penagihan atau pada akhir hari, Seksi Iuran mengajukan satu setoran berisi pembayaran yang belum disetor dan nominal fisik yang diserahkan; (3) sistem menghitung total catatan pembayaran; (4) Bendahara mencocokkan rekap dengan uang yang diterima; (5) jika cocok, Bendahara mengonfirmasi setoran; jika berbeda, Bendahara mencatat nominal aktual, selisih, dan keterangan untuk tindak lanjut. Status cukup: diajukan, terkonfirmasi, selisih. Draft setoran harian otomatis tetap berstatus DIAJUKAN tetapi totalDisetor masih null, sehingga belum dianggap sebagai penyerahan uang fisik; pembayaran di dalamnya masih dapat dilepas melalui pembatalan pembayaran yang disetujui Ketua, dengan audit dan penyesuaian total draft. Setelah nominal fisik diserahkan (totalDisetor terisi), relasi pembayaran dikunci dan pembatalan pembayaran harus menunggu rekonsiliasi setoran. Pengajuan setoran ditolak jika salah satu pembayaran memiliki permintaan pembatalan yang masih menunggu keputusan; penguncian pembayaran di database menyerialkan kedua tindakan agar tidak ada permintaan yang tertinggal setelah penyerahan. Setoran yang sudah diserahkan mengunci relasi pembayaran agar tidak disertakan dua kali. Tidak ada pemeriksaan/approval tambahan untuk setoran yang sudah cocok.

## 9. Keamanan, privasi, dan audit

Segregation of duties: pengaju bukan pemeriksa/konfirmator dan tidak boleh meminta perbaikan atas setoran yang diajukannya sendiri, termasuk Ketua. Seksi Iuran tidak dapat mengonfirmasi setoran sendiri atau mengelola kas. Ketua dapat mengajukan dan memverifikasi setoran sebagai pengambilalihan, tetapi sistem menolak verifikasi maupun permintaan perbaikan oleh pengaju setoran yang sama. Bendahara hanya memvalidasi setoran dengan mencocokkan rekap dan uang fisik, lalu mengonfirmasi setoran atau mencatat selisih; tidak memvalidasi ulang, mengubah, atau menyetujui rincian pembayaran pelanggan asal. Scope wilayah/pemilik ditegakkan di server.

## 10. Relasi modul

Relasi: pembayaran, kas, periode, laporan, audit.

Perubahan lintas modul harus konsisten dalam transaksi database bila menyangkut saldo, status, alokasi, atau relasi yang harus atomik. Gunakan constraint database untuk aturan integritas yang dapat ditegakkan pada tingkat penyimpanan.

## 11. Kondisi halaman dan notifikasi

- **Loading:** tampilkan skeleton/indikator pada area data; cegah submit ganda.
- **Empty:** jelaskan bahwa belum ada data dan tampilkan aksi awal hanya jika pengguna berhak.
- **Error:** tampilkan pesan aman, pertahankan filter/form yang valid, dan sediakan retry.
- **Validasi:** tampilkan error dekat field dan ringkasan error untuk form panjang.
- **Sukses:** tampilkan konfirmasi dan perbarui data sumber tanpa menggandakan operasi.
- **Tidak berwenang:** server menolak akses; UI tidak membocorkan keberadaan data di luar scope.
- **Konflik data:** tampilkan bahwa data berubah atau status tidak lagi memenuhi syarat; minta pengguna memuat ulang.

## 12. Kriteria penerimaan

Tidak ada pembayaran masuk dua setoran; total dihitung server; pengaju tidak dapat memverifikasi atau meminta perbaikan atas setoran sendiri; setoran cocok dapat langsung dikonfirmasi Bendahara tanpa approval lanjutan; selisih terlihat dan tercatat; status setoran konsisten.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
