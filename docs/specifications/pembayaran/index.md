# Spesifikasi Halaman: Pembayaran

## 1. Identitas
- **Nama:** Pembayaran
- **Route utama:** `/pembayaran`
- **Modul:** pembayaran
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan
Mencatat penerimaan uang dari pelanggan serta menjaga ledger dan kuitansi.

## 3. Aktor dan hak akses
Bendahara dan Seksi Iuran mencatat sesuai permission; Ketua menyetujui pembatalan; Pelindung dan role terkait baca.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data
Daftar: nomor transaksi, pelanggan, nomor tagihan, tanggal, nominal, metode, pencatat, status. Detail: alokasi ke tagihan, kuitansi, histori pembatalan/koreksi.

## 5. Pencarian, filter, dan navigasi data
Cari nomor transaksi/nama pelanggan; filter tanggal, metode, status, wilayah; sorting dan pagination. Scope wilayah diterapkan server.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan
Catat pembayaran; lihat detail; cetak kuitansi; ajukan pembatalan; setujui/tolak pembatalan oleh Ketua; eksekusi pembalikan oleh role yang diberi kewenangan setelah persetujuan.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi
Form: pelanggan/tagihan, nominal, tanggal penerimaan, metode (tunai/transfer/QRIS/e-wallet/lainnya), referensi/catatan bila relevan. Validasi nominal positif, tagihan valid dan belum dibatalkan, batas nominal terhadap sisa atau mekanisme kredit yang disahkan, tanggal valid, idempotency key.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur
Status pembayaran aktif/dibatalkan. Pencatatan mengalokasikan pembayaran ke tagihan dan memperbarui status secara transaksional. Pembatalan bukan delete/update langsung: permohonan beralasan, persetujuan Ketua, reversal ledger, pembaruan saldo tagihan, audit lengkap. Bukti tambahan tidak diwajibkan untuk pencatatan rutin Seksi Iuran; informasi tercermin di invoice.

## 9. Keamanan, privasi, dan audit
Seksi Iuran hanya data wilayah tugas dan tidak boleh menyetujui atau mengeksekusi pembatalan sendiri. Ketua menyetujui. Dilarang mengubah transaksi final tanpa reversal. Data pembayaran warga dibatasi ke akun tertaut.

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
Nomor transaksi unik; ledger dan saldo konsisten; reversal mempertahankan transaksi asal; tanpa persetujuan tidak ada pembatalan; kuitansi menampilkan data benar.

Tambahan wajib:
- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi
Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
