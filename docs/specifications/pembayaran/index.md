# Spesifikasi Halaman: Pembayaran

## 1. Identitas

- **Nama:** Pembayaran
- **Route utama:** `/pembayaran`
- **Modul:** pembayaran
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Mencatat penerimaan uang dari pelanggan serta menjaga ledger dan kuitansi.

## 3. Aktor dan hak akses

Seksi Iuran adalah pelaksana rutin pencatatan pembayaran pelanggan: petugas memeriksa kecocokan pembayaran terhadap tagihan, memastikan uang benar-benar diterima, lalu mencatat transaksi di wilayah tugasnya. Ketua dapat mengambil alih pencatatan lintas wilayah saat diperlukan, dengan identitas dan audit Ketua sendiri. Pencatatan langsung memperbarui ledger/tagihan dan kuitansi tanpa menunggu persetujuan Bendahara. Bendahara hanya membaca rekap dan memvalidasi pertanggungjawaban uang melalui proses setoran; Bendahara tidak memvalidasi atau menyetujui pembayaran pelanggan satu per satu. Ketua menangani persetujuan pembatalan dan tidak memiliki hak mengajukan pembatalan atas nama dirinya sendiri. Pelindung dan role terkait hanya membaca sesuai permission.

## 4. Ringkasan tampilan dan data

Daftar: nomor transaksi, pelanggan, nomor tagihan, tanggal, nominal, metode, pencatat, status. Detail: alokasi ke tagihan, kuitansi, histori pembatalan/koreksi.

## 5. Pencarian, filter, dan navigasi data

Cari nomor transaksi/nama pelanggan; filter tanggal, metode, status, wilayah; sorting dan pagination. Scope wilayah diterapkan server.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Seksi Iuran: validasi pembayaran terhadap tagihan dan penerimaan uang, catat pembayaran, lihat detail, cetak kuitansi, serta dapat mengajukan pembatalan dengan alasan. Ketua dapat mengambil alih pencatatan pembayaran lintas wilayah, tetapi tetap tidak dapat mengajukan atau menyetujui pembatalan untuk transaksi yang diajukan sendiri. Bendahara: lihat/filter rekap pembayaran sebagai bahan rekonsiliasi setoran dan dapat mengajukan pembatalan dengan alasan; tidak memvalidasi, mencatat, mengedit, atau menyetujui transaksi pembayaran pelanggan satu per satu. Ketua: satu-satunya pihak yang menyetujui/menolak permohonan pembatalan yang diajukan pihak lain. Pembalikan setelah persetujuan dijalankan melalui workflow tercatat oleh role yang diberi kewenangan.

## 7. Formulir dan validasi

Form: pelanggan/tagihan, nominal, tanggal penerimaan, metode (tunai/transfer/QRIS/e-wallet/lainnya), referensi/catatan bila relevan. Validasi nominal positif, tagihan valid dan belum dibatalkan, batas nominal terhadap sisa atau mekanisme kredit yang disahkan, tanggal valid, idempotency key.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Status pembayaran aktif/dibatalkan. Sebelum mencatat transaksi, Seksi Iuran memeriksa identitas pelanggan, tagihan/periode, sisa tagihan, dan nominal yang diterima; Seksi Iuran hanya mencatat uang yang benar-benar diterima. Transaksi langsung tercatat pada tagihan/ledger dan kuitansi tanpa menunggu persetujuan Bendahara. Inilah validasi pembayaran pelanggan. Bendahara tidak mengulangi validasi tersebut dan tidak menyetujui transaksi satu per satu; Bendahara memvalidasi setoran dengan mencocokkan rekap transaksi yang sudah dicatat Seksi Iuran terhadap uang fisik yang diserahkan. Pembatalan memerlukan alasan dan persetujuan Ketua, kemudian dilakukan reversal ledger yang mempertahankan transaksi asal, alokasi, saldo tagihan, pelaku, waktu, dan audit. Pembayaran tunai yang masih terikat pada draft setoran harian (jumlah fisik belum diserahkan) dapat dimohonkan pembatalannya; setelah disetujui, relasi dilepas dan total draft disesuaikan atau draft kosong dihapus. Pembayaran yang sudah diserahkan atau diverifikasi dalam setoran harus melalui rekonsiliasi setoran sebelum dapat dibatalkan. Setoran tidak boleh diserahkan ketika salah satu pembayaran di dalamnya memiliki permintaan pembatalan yang masih menunggu keputusan. Bukti tambahan tidak diwajibkan untuk pencatatan rutin Seksi Iuran karena informasi tercermin pada invoice.

## 9. Keamanan, privasi, dan audit

Seksi Iuran hanya mengakses data wilayah tugas; bertanggung jawab atas validasi dan pencatatan pembayaran pelanggan yang diterimanya, tetapi tidak boleh menyetujui atau mengeksekusi pembatalan sendiri. Ketua dapat mencatat pembayaran lintas wilayah sebagai pengambilalihan tugas dan menjadi satu-satunya approver pembatalan, tetapi tidak dapat mengajukan pembatalan atas transaksi yang dicatatnya sendiri. Bendahara hanya memeriksa rekap dan memvalidasi setoran, bukan memvalidasi/mencatat/meng-approve pembayaran pelanggan; Bendahara boleh mengajukan pembatalan tetapi tidak menyetujuinya. Dilarang mengubah transaksi final tanpa reversal. Data pembayaran warga dibatasi ke akun tertaut.

## 10. Relasi modul

Relasi: tagihan, pelanggan, tunggakan, setoran, kas, kuitansi, audit.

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

Nomor transaksi unik; Seksi Iuran memvalidasi pembayaran terhadap tagihan dan uang yang diterima sebelum pencatatan; pembayaran yang dicatat langsung tercermin pada ledger/tagihan; Bendahara hanya memvalidasi setoran dan tidak menyetujui pembayaran pelanggan satu per satu; reversal mempertahankan transaksi asal; tanpa persetujuan Ketua tidak ada pembatalan; kuitansi menampilkan data benar.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
