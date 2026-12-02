# Spesifikasi Halaman: Setoran Petugas

## 1. Identitas
- **Nama:** Setoran Petugas
- **Route utama:** `/setoran`
- **Modul:** setoran
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan
Merekonsiliasi pembayaran yang dikumpulkan petugas dengan uang yang diserahkan ke Bendahara.

## 3. Aktor dan hak akses
Seksi Iuran mengajukan; Bendahara memverifikasi; Ketua dan Pelindung membaca sesuai permission.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data
Daftar: nomor setoran, petugas, tanggal/periode, jumlah transaksi, total sistem, jumlah fisik, selisih, status. Detail memuat transaksi yang disertakan dan verifikasi.

## 5. Pencarian, filter, dan navigasi data
Cari nomor/petugas; filter tanggal, status, petugas; sorting; pagination. Petugas hanya melihat setoran sendiri/wilayahnya.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan
Buat setoran; pilih pembayaran yang belum disetor; ajukan; Bendahara verifikasi atau tandai selisih; lihat detail. Pengaju tidak dapat memverifikasi setoran sendiri.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi
Form: tanggal setoran, pembayaran terpilih, jumlah fisik diserahkan, catatan selisih/alasan. Total sistem dihitung server dari pembayaran terpilih; tidak menerima total hasil hitung client sebagai kebenaran. Pembayaran harus aktif, belum terikat setoran lain, dan dimiliki cakupan petugas.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur
Status: diajukan, diverifikasi, selisih. Ajukan mengunci hubungan transaksi setoran secara atomik. Verifikasi menyimpan pemeriksa, waktu, nominal sistem/fisik, dan catatan. Selisih tidak boleh disembunyikan; tindak lanjut dan penyelesaiannya harus tercatat. Setoran dilakukan setiap hari atau setelah sesi penagihan.

## 9. Keamanan, privasi, dan audit
Segregation of duties: pengaju bukan verifikator. Seksi Iuran tidak dapat mengelola kas atau verifikasi. Bendahara tidak boleh mengubah rincian pembayaran asal. Scope wilayah/pemilik ditegakkan di server.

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
Tidak ada pembayaran masuk dua setoran; total dihitung server; pengaju tidak verifikasi sendiri; selisih terlihat dan tercatat; status setoran konsisten.

Tambahan wajib:
- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi
Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
