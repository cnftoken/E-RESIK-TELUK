# Spesifikasi Halaman: Kategori Pelanggan

## 1. Identitas

- **Nama:** Kategori Pelanggan
- **Route utama:** `/kategori`
- **Modul:** kategori
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Mengelompokkan pelanggan dan menjadi dasar pemilihan tarif serta segmentasi informasi.

## 3. Aktor dan hak akses

Ketua dan Sekretaris mengelola; pengurus lain membaca sesuai kebutuhan; Pelindung baca.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Daftar: kode, nama, deskripsi, status, jumlah pelanggan, tarif aktif bila boleh dilihat. Detail: atribut kategori dan relasi tarif/pelanggan.

## 5. Pencarian, filter, dan navigasi data

Cari kode/nama; filter status; sorting; pagination.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Tambah kategori; ubah atribut; aktif/nonaktif; lihat detail. Tidak menghapus kategori yang sudah digunakan.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Form: kode unik, nama, deskripsi opsional, status. Validasi trim, panjang, keunikan kode/nama sesuai kebijakan, status valid.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Kategori aktif dapat dipilih untuk pelanggan baru dan konfigurasi tarif. Menonaktifkan kategori tidak mengubah kategori pelanggan lama atau histori tagihan; kategori nonaktif tidak dapat dipilih untuk pendaftaran baru.

## 9. Keamanan, privasi, dan audit

Mutasi hanya oleh Ketua/Sekretaris. Role lain baca saja sesuai permission. Audit setiap perubahan; data historis mempertahankan identitas kategori saat transaksi dibuat.

## 10. Relasi modul

Relasi: pelanggan, tarif, target pengumuman, laporan.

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

Kategori terpakai tidak dapat dihapus; kategori nonaktif tidak tersedia untuk entri baru; histori tetap terbaca; akses mutasi diuji.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
