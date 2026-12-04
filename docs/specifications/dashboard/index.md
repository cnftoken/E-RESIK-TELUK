# Spesifikasi Halaman: Dashboard Pengurus

## 1. Identitas

- **Nama:** Dashboard Pengurus
- **Route utama:** `/dashboard`
- **Modul:** dashboard
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Ringkasan lintas modul sesuai permission dan cakupan wilayah pengguna.

## 3. Aktor dan hak akses

Ketua, Sekretaris, Bendahara, Seksi Iuran, Seksi Operasional, Seksi Penyuluhan, Pelindung.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Kartu ringkasan: jumlah pelanggan aktif; tagihan periode berjalan (jumlah dan nominal); pembayaran masuk; saldo tunggakan; setoran menunggu validasi Bendahara atau memiliki selisih; saldo kas periode aktif bila berhak; jadwal pengangkutan mendatang; keluhan baru/diproses; kegiatan penyuluhan mendatang. Grafik tren pembayaran/tagihan dan ringkasan aktivitas hanya jika datanya tersedia dan izin mengizinkan.

## 5. Pencarian, filter, dan navigasi data

Filter periode tanggal, wilayah (hanya lintas wilayah bagi role berwenang), kategori jika relevan. Filter harus konsisten diterapkan ke semua kartu dan grafik.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Klik kartu membuka modul terkait dengan filter yang sama. Klik aktivitas membuka detail jika pengguna memiliki izin baca. Tidak ada mutasi transaksi langsung dari dashboard.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Data harus berasal dari query agregat server yang menerapkan permission dan scope; angka nominal tidak boleh ditampilkan kepada role yang tidak berhak. Seksi Iuran dan Operasional hanya melihat wilayah tugas; Warga diarahkan ke Portal, bukan dashboard pengurus.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Kartu yang tidak diizinkan tidak ditampilkan dan endpoint datanya juga tidak dipanggil. Data kosong ditampilkan sebagai nol hanya jika query sukses dan memang tidak ada data; kegagalan query ditampilkan sebagai error, bukan nol.

## 9. Keamanan, privasi, dan audit

Dashboard tidak menjadi sumber kebenaran transaksi. Untuk keuangan, Bendahara melihat ringkasan pembayaran yang dicatat Seksi Iuran, setoran yang perlu divalidasi/berselisih, penerimaan, pengeluaran, dan saldo. Dashboard tidak menambahkan tahap persetujuan pembayaran. Seluruh aksi dilakukan di modul asal dan dicatat audit di sana.

## 10. Relasi modul

Setiap kartu sesuai hasil query sumber; filter memengaruhi seluruh komponen; role tanpa permission tidak menerima data sensitif; tidak ada kebocoran lintas wilayah; skeleton/loading, empty, error, dan retry tersedia.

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

- Kartu saldo kas hanya tersedia bagi role dengan `kas.baca` dan menampilkan saldo buku kas periode aktif.
- Kartu setoran hanya tersedia bagi role dengan `setoran.verifikasi` dan menghitung setoran diajukan/berselisih sesuai periode serta scope wilayah.
- Aktivitas setoran hanya tersedia bagi role dengan `setoran.ajukan` atau `setoran.verifikasi`; pengaju dibatasi pada setoran milik akun sendiri, sedangkan verifikator dapat melihat antrean sesuai cakupan wilayah. Permission `setoran.baca` saja memberikan akses ke halaman Setoran, bukan ringkasan aktivitas dashboard.
- Kartu keluhan hanya tersedia bagi role dengan `keluhan.proses` dan menampilkan keluhan baru/diproses sesuai scope wilayah.
- Ringkasan operasional dan penyuluhan hanya dipanggil bagi role yang memiliki permission modul terkait.
- Filter wilayah diterapkan pada pelanggan, tagihan, tunggakan, aktivitas, setoran, keluhan, dan operasional; data organisasi yang tidak memiliki dimensi wilayah ditandai sebagai agregat organisasi.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.


## 14. Dashboard khusus Ketua dan Bendahara

### Ketua
Dashboard Ketua memprioritaskan kondisi organisasi, keuangan, pembayaran, tunggakan, operasional, keluhan, penyuluhan, aktivitas terbaru, dan pengawasan/persetujuan. Ketua dapat membuka rincian transaksi keuangan secara read-only.

### Bendahara
Dashboard Bendahara memprioritaskan saldo kas, pemasukan/pengeluaran periode, setoran yang perlu diverifikasi, selisih, pengajuan pengeluaran, dan laporan yang perlu diajukan.

Perbedaan dashboard tidak mengubah kewenangan mutasi pada modul sumber; seluruh data tetap mengikuti permission server.


## 15. Kartu pengajuan pengeluaran

Dashboard Ketua menampilkan jumlah permintaan pengeluaran yang masih menunggu keputusan dan mengarahkan ke `/persetujuan`. Dashboard Bendahara menampilkan jumlah pengajuan milik akun Bendahara yang masih menunggu dan mengarahkan ke `/keuangan`. Query menggunakan `permintaan_persetujuan` dengan filter jenis dan status di server; Bendahara tidak dapat melihat antrean milik Bendahara lain.


## 16. Monitoring pengesahan laporan

Dashboard Ketua menghitung pengajuan pengeluaran dan laporan keuangan bulanan yang masih menunggu keputusan. Bendahara hanya melihat jumlah pengajuan pengeluaran milik akunnya sendiri; riwayat status lengkap tersedia pada halaman Keuangan.
