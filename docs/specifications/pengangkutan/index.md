# Spesifikasi Halaman: Pengangkutan & Operasional

## 1. Identitas

- **Nama:** Pengangkutan & Operasional
- **Route utama:** `/pengangkutan`
- **Modul:** pengangkutan
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Merencanakan jadwal/rute, menugaskan petugas dan kendaraan, mencatat realisasi, kendala, serta kondisi sarana.

## 3. Aktor dan hak akses

Seksi Operasional pada wilayah tugas; Ketua lintas wilayah; petugas lapangan sesuai penugasan; role lain hanya bila diberi akses baca.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Daftar jadwal: tanggal/waktu, wilayah, rute, kendaraan, petugas, status, realisasi. Panel pendukung: rute, kendaraan/peralatan, daftar petugas, kendala, dokumentasi dan histori.

## 5. Pencarian, filter, dan navigasi data

Filter tanggal, wilayah, rute, status jadwal/realisasi, petugas, kendaraan. Seksi Operasional hanya scope wilayah tugas. Rute, kendaraan, dan petugas lapangan wajib memiliki wilayah layanan yang sama dengan jadwal; data lama yang belum dipetakan harus ditetapkan oleh Ketua. Cari kode/nama rute atau petugas.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Buat/ubah/nonaktifkan rute; kode rute dibuat otomatis dengan format `RTE-YYYYMM-NNNNNN`; buat/ubah/publikasikan/jadwalkan ulang/batalkan jadwal; tetapkan/ganti petugas; catat hasil lapangan; periksa/konfirmasi realisasi; catat kendala; catat kondisi/kerusakan/perawatan kendaraan dan alat; unggah dokumentasi setelah realisasi.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Jadwal: nomor jadwal dibuat otomatis oleh server dengan format `JDL-YYYYMM-NNNNNN`; formulir hanya menerima tanggal, waktu, frekuensi, wilayah, rute, kendaraan, petugas, dan catatan. Realisasi: waktu, hasil selesai/sebagian/batal, lokasi terlayani/tidak, kendala, volume bila tersedia. Dokumentasi: file foto tervalidasi. Perubahan/pembatalan wajib alasan.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Status jadwal: draft, dipublikasikan, selesai, dibatalkan. Realisasi: selesai, sebagian, batal. Kendala: buka, ditangani, selesai. Petugas lapangan mencatat hasil; Seksi Operasional memeriksa dan mengonfirmasi. Pemisahan autentikasi pencatat dan pemeriksa menunggu model akun petugas lapangan ditetapkan sesuai keputusan bisnis. Riwayat jadwal/realisasi tidak ditimpa. Foto hanya dapat diunggah setelah realisasi tercatat.

## 9. Keamanan, privasi, dan audit

Seksi Operasional dapat mengelola jadwal/rute/penugasan rutin tanpa approval Ketua, tetapi seluruh perubahan diaudit. Tidak dapat mengubah master wilayah, mengelola akun/permission, mengakses keuangan, atau menyetujui belanja. Wilayah assignment wajib.

## 10. Relasi modul

Relasi: wilayah, pelanggan sebagai target layanan, petugas/pengguna, kendaraan, keluhan, pengumuman, portal warga, laporan.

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

Tidak ada operasi lintas wilayah; jadwal yang dipublikasikan muncul hanya pada target; catatan realisasi tidak hilang; konfirmasi terpisah dari input lapangan; upload file tervalidasi; histori perubahan utuh.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
