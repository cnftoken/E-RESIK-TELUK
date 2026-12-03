# Spesifikasi Halaman: Wilayah

## 1. Identitas

- **Nama:** Wilayah
- **Route utama:** `/wilayah`
- **Modul:** wilayah
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Mengelola hierarki wilayah administratif dan cakupan layanan.

## 3. Aktor dan hak akses

Ketua dan Sekretaris mengelola; seluruh role pengurus dapat membaca sesuai kebutuhan; Seksi Iuran/Operasional hanya scope tugas; Pelindung baca.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Daftar pohon/hierarki: kode, nama, tingkat (RW/RT/Blok), induk, status aktif. Detail menampilkan anak wilayah, pelanggan terkait, dan relasi operasional yang relevan.

## 5. Pencarian, filter, dan navigasi data

Cari kode/nama; filter tingkat, induk, status; urut kode/nama; pagination atau tree expansion sesuai volume.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Tambah wilayah; ubah nama/kode/induk; aktif/nonaktif; lihat detail dan anak wilayah. Penghapusan permanen tidak tersedia jika sudah direferensikan.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Form: kode, nama, tingkat, wilayah induk, status. Validasi tingkat hierarki, induk aktif dan sesuai tingkat, kode unik dalam aturan organisasi, tidak boleh menjadikan dirinya/keturunannya sebagai induk, dan tidak boleh membentuk siklus.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Hierarki RW > RT > Blok (jika Blok digunakan organisasi). Wilayah yang memiliki pelanggan/transaksi/riwayat tidak dihapus; nonaktifkan dan pertahankan referensi historis. Perubahan cakupan harus tercermin pada query baru tanpa mengubah snapshot histori.

## 9. Keamanan, privasi, dan audit

Seksi Iuran dan Operasional tidak boleh mengelola master atau mengakses wilayah di luar assignment. Scope wilayah harus divalidasi server. Semua perubahan hierarki diaudit.

## 10. Relasi modul

Relasi: pelanggan, jadwal/rute pengangkutan, target pengumuman/penyuluhan, laporan.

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

Tidak ada siklus; induk valid; kode unik; referensi historis terjaga; role tanpa izin mutasi ditolak server-side; perubahan tercatat.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
