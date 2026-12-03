# Spesifikasi Halaman: Pengumuman

## 1. Identitas

- **Nama:** Pengumuman
- **Route utama:** `/pengumuman`
- **Modul:** pengumuman
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Menyampaikan informasi resmi kepada warga dengan segmentasi wilayah/kategori dan jadwal publikasi.

## 3. Aktor dan hak akses

Ketua dan Sekretaris dapat mengelola semua jenis; Seksi Penyuluhan hanya `umum` dan `penyuluhan`. Warga membaca hanya yang dipublikasikan dan sesuai target.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Daftar: judul, jenis, prioritas, status publikasi, target, waktu tayang, kedaluwarsa. Detail: isi, target wilayah/kategori, lampiran bila diizinkan, histori.

## 5. Pencarian, filter, dan navigasi data

Cari judul/isi; filter jenis, status, prioritas, target, tanggal; sorting publikasi; pagination.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Buat draft; ubah; jadwalkan/publikasikan; arsipkan; lihat pratinjau target. Perubahan pengumuman yang telah tayang harus tercatat.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Form: judul, isi, jenis (umum/pengangkutan/penyuluhan/tagihan), prioritas, target wilayah/kategori, waktu publikasi, kedaluwarsa. Validasi judul/isi, waktu, target, dan izin pembuat. Permission kategori diperiksa pada create, list, detail, publish, dan archive; Seksi Penyuluhan tidak dapat mengelola jenis tagihan/pengangkutan.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Hanya tampil di portal jika dipublikasikan, belum diarsipkan, waktu tayang tercapai, belum kedaluwarsa, dan cocok dengan wilayah/kategori warga. Status draft/terjadwal/terbit/arsip perlu konsisten dengan model status yang dipilih saat implementasi; enum final **Perlu keputusan bisnis**.

## 9. Keamanan, privasi, dan audit

Konten tidak boleh memuat data keuangan pribadi atau data identitas warga. Role hanya mengelola sesuai permission. Perubahan dan publikasi diaudit.

## 10. Relasi modul

Relasi: wilayah, kategori, penyuluhan, pengangkutan, portal warga.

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

Pengumuman tidak muncul sebelum waktunya atau setelah kedaluwarsa/arsip; target segmentasi akurat; akses edit ditolak untuk role tanpa izin.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
