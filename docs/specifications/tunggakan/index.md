# Spesifikasi Halaman: Tunggakan

## 1. Identitas

- **Nama:** Tunggakan
- **Route utama:** `/tunggakan`
- **Modul:** tunggakan
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Memantau dan menindaklanjuti tagihan yang belum lunas.

## 3. Aktor dan hak akses

Seksi Iuran menindaklanjuti tunggakan di wilayah tugas; Bendahara membaca rekap untuk pemantauan keuangan; Ketua dapat membatalkan tunggakan sesuai permission dan alasan yang diaudit, serta Pelindung membaca sesuai permission.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Daftar: nomor tunggakan, pelanggan, periode/nomor tagihan, nominal awal, sisa, jatuh tempo, status, petugas. Detail: riwayat tindak lanjut dan transaksi terkait.

## 5. Pencarian, filter, dan navigasi data

Cari pelanggan/nomor; filter wilayah, periode, umur tunggakan, status; sorting sisa/jatuh tempo; pagination.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Mulai penagihan; catat hasil komunikasi/tindak lanjut; lihat detail. Pembayaran dicatat di modul Pembayaran. Ketua dapat membatalkan tunggakan dengan alasan yang tercatat; pembatalan tidak menghapus tagihan, pembayaran, atau histori ledger.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Catatan tindak lanjut: tanggal, hasil, catatan, petugas. Validasi keterkaitan dengan tagihan dan scope wilayah. Jangan menerima nominal pembayaran sebagai pengganti transaksi pembayaran resmi.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Status: terbuka, dalam_penagihan, lunas, dibatalkan. Status lunas mengikuti ledger pembayaran, bukan diubah manual. Tagihan dibatalkan memperbarui status tunggakan melalui workflow yang sama.

## 9. Keamanan, privasi, dan audit

Seksi Iuran hanya wilayah assignment; tidak melihat detail keluhan operasional atau kas. Ketua memiliki cakupan lintas wilayah dan dapat melakukan pembatalan tunggakan yang diizinkan dengan alasan serta audit. Bendahara menggunakan ringkasan tunggakan untuk laporan dan tidak perlu menyetujui tindak lanjut penagihan. Catatan tidak boleh memuat data sensitif berlebihan. Setiap tindak lanjut dicatat.

## 10. Relasi modul

Relasi: tagihan, pelanggan, pembayaran, keluhan tagihan, laporan.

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

Sisa tunggakan sama dengan saldo tagihan; pembayaran memperbarui status otomatis; filter wilayah tidak dapat dilewati; tindakan tercatat.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
