# Spesifikasi Halaman: Pengguna & Undangan

## 1. Identitas

- **Nama:** Pengguna & Undangan
- **Route utama:** `/pengguna`
- **Modul:** pengguna
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Mengelola akun pengurus dan status akun warga sesuai batas kewenangan, tanpa membuka pendaftaran mandiri pengurus.

## 3. Aktor dan hak akses

Ketua mengelola seluruh akun; Sekretaris mengelola akun sesuai delegasi dan tidak mengelola Ketua/Pelindung; role lain tidak boleh.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Daftar: nama, email, role, status, wilayah tugas, verifikasi, terakhir aktif jika tersedia. Detail: role, status, undangan, wilayah assignment, histori tindakan yang diizinkan. Ketua dapat mengubah penempatan wilayah Seksi Iuran dan Seksi Operasional langsung dari manajemen pengguna; Sekretaris tidak dapat mengubah assignment wilayah.

## 5. Pencarian, filter, dan navigasi data

Cari nama/email; filter role, status, wilayah, status undangan; sorting; pagination.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Undang pengurus; lihat status undangan; nonaktif/aktifkan akun sesuai delegasi; reset password setelah verifikasi; cabut sesi. Role ditetapkan saat undangan dan tidak dapat diedit bebas dari daftar.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Form undangan: nama, email, role target, wilayah tugas jika role membutuhkan, masa berlaku undangan. Wilayah tugas wajib dipilih dari daftar wilayah aktif untuk Seksi Iuran dan Seksi Operasional; role lain tidak menerima assignment wilayah. Ketua dapat mengubah assignment kedua role tersebut pada daftar pengguna, dengan audit nilai lama/baru. Validasi email unik, role target diizinkan, assignment wilayah valid, Sekretaris hanya mengundang Seksi Iuran/Operasional/Penyuluhan. Warga tidak diundang; Warga daftar mandiri.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Ketua dapat mengundang role pengurus; Sekretaris hanya seksi Iuran, Operasional, Penyuluhan. Sekretaris tidak dapat mengubah/menonaktifkan Ketua atau Pelindung. Ketua tidak meminta persetujuan role lain. Perubahan status mencabut sesi bila perlu.

## 9. Keamanan, privasi, dan audit

Tidak menampilkan password/token undangan setelah dibuat. Token disimpan aman, kedaluwarsa dan sekali pakai. Semua mutasi akun diaudit. Penautan manual warga ke pelanggan tidak tersedia tanpa workflow khusus yang disahkan.

## 10. Relasi modul

Relasi: role/permission, wilayah tugas, Better Auth session, audit, pelanggan untuk akun warga.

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

Delegasi undangan diuji; role target ilegal ditolak; Sekretaris tidak dapat memodifikasi Ketua/Pelindung atau assignment wilayah; Ketua dapat mengubah assignment Seksi Iuran/Operasional; kedua role wajib memiliki wilayah aktif; perubahan assignment diaudit; undangan sekali pakai/kedaluwarsa; reset setelah verifikasi mencabut sesi.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
