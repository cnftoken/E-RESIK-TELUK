# Spesifikasi Halaman: Penyuluhan & Kegiatan Warga

## 1. Identitas

- **Nama:** Penyuluhan & Kegiatan Warga
- **Route utama:** `/penyuluhan`
- **Modul:** penyuluhan
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Merencanakan kegiatan edukasi, sosialisasi, kerja bakti, dan kesehatan lingkungan serta mencatat peserta dan hasil.

## 3. Aktor dan hak akses

Seksi Penyuluhan; Ketua dan role lain sesuai delegasi; warga hanya melihat kegiatan publik.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Daftar: judul, jenis, tanggal, lokasi, penanggung jawab, status, visibilitas. Detail: deskripsi, target wilayah, peserta, kehadiran, dokumentasi, histori.

## 5. Pencarian, filter, dan navigasi data

Cari judul/lokasi; filter jenis, tanggal, status, wilayah, visibilitas; sorting tanggal/status.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Buat/ubah kegiatan; atur publikasi; kelola peserta; catat kehadiran; ubah status; tambah dokumentasi. Pembatalan wajib alasan.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Form: nomor kegiatan dibuat otomatis oleh server dengan format `KGT-YYYYMM-NNNNNN`; judul, jenis (sosialisasi/edukasi/kerja bakti/pemeriksaan kesehatan lingkungan), jadwal, lokasi, deskripsi, penanggung jawab, target, dan visibilitas. Validasi waktu, lokasi, status, target wilayah dan kategori.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Status: draft, terjadwal, berlangsung, selesai, dibatalkan. Perubahan status mengikuti urutan workflow; peserta/kehadiran dan dokumentasi dipertahankan. Kegiatan publik hanya tampil jika status/visibilitas memenuhi syarat.

## 9. Keamanan, privasi, dan audit

Seksi Penyuluhan tidak mengakses keuangan, keluhan pembayaran, atau mengelola role. Publikasi tidak otomatis membuat kegiatan terlihat: harus aktif, ditandai publik, dan target cocok. Audit perubahan dan kehadiran.

## 10. Relasi modul

Relasi: pelanggan/peserta, wilayah, pengumuman, portal warga, laporan.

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

Kegiatan publik sesuai target; status transisi valid; peserta dan kehadiran tercatat; kegiatan batal tidak tampil sebagai agenda aktif; role non-penanggung jawab ditolak.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
