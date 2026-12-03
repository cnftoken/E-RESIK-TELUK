# Spesifikasi Halaman: Pelanggan

## 1. Identitas

- **Nama:** Pelanggan
- **Route utama:** `/pelanggan`
- **Modul:** pelanggan
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Mengelola identitas pelanggan retribusi dan status layanan.

## 3. Aktor dan hak akses

Ketua, Sekretaris, Bendahara, Seksi Iuran (baca wilayah), Seksi Operasional (baca wilayah seperlunya), Pelindung (baca).

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Daftar: nomor pelanggan, nama, alamat singkat, RT/RW, wilayah, kategori, status, kontak tersamarkan. Detail: data identitas, NIK tersamarkan, alamat, kontak, kategori, wilayah, status, relasi akun warga, ringkasan tagihan/pembayaran sesuai permission.

## 5. Pencarian, filter, dan navigasi data

Cari nomor pelanggan/nama/telepon secara aman; filter wilayah, kategori, status; sorting nama/nomor/status; pagination server-side. Scope wilayah diterapkan sebelum filter: Seksi Iuran dan Seksi Operasional hanya melihat pelanggan pada wilayah tugas yang ditetapkan pada akun; Warga hanya melihat data pelanggan yang tertaut pada akunnya sendiri; Ketua, Sekretaris, Bendahara, Seksi Penyuluhan, dan Pelindung mengikuti permission masing-masing tanpa filter wilayah.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Tambah pelanggan; lihat detail; ubah data; ubah status aktif/nonaktif/pindah; ekspor hanya bila ada izin laporan yang relevan. Pembuatan pelanggan administratif membuat akun Warga tertaut sesuai alur resmi.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Form: nama lengkap, NIK, alamat, RT/RW, wilayah, kategori, nomor telepon, email. Validasi wajib, format NIK/telepon, keunikan NIK/telepon/email, wilayah dan kategori aktif. Nomor pelanggan dibuat otomatis oleh server dengan format `PLG-YYYY-NNNNNN`, menggunakan penghitung transaksional yang aman terhadap pendaftaran bersamaan, dan tidak berubah saat nomor kontak diperbarui. Migrasi data mengubah nomor lama yang sebelumnya berasal dari telepon menjadi nomor pelanggan permanen dengan urutan per tahun pendaftaran. Password awal tidak dibagikan; reset dilakukan setelah verifikasi identitas.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Status administrasi pelanggan dan status layanan adalah dua hal terpisah. Status layanan terdiri dari `menunggu_aktivasi`, `aktif`, `ditangguhkan`, `nonaktif`, dan `pindah`. Pelanggan baru menunggu aktivasi layanan; akun Warga tetap dapat digunakan untuk melihat informasi status. Aktivasi oleh Ketua/Sekretaris yang memiliki `pelanggan.ubah` wajib menyimpan tanggal mulai layanan dan tanggal mulai penagihan. Tanggal penagihan tidak boleh mendahului tanggal mulai layanan. Aktivasi, penangguhan, dan perubahan status layanan dicatat pada audit log.

Tagihan bulanan hanya boleh dibuat untuk pelanggan dengan status administrasi `aktif`, status layanan `aktif`, dan tanggal mulai penagihan tidak lebih akhir dari hari pertama periode tagihan. Jika tanggal mulai penagihan jatuh di tengah bulan, tagihan pertama dimulai pada periode bulan berikutnya; prorata tidak dihitung. Pelanggan menunggu aktivasi atau ditangguhkan tidak masuk generate tagihan baru. Tagihan historis dan pembayaran tetap dipertahankan saat status berubah.

Pelanggan aktif dapat ditagih. Nonaktif/pindah tidak boleh masuk generate tagihan baru setelah tanggal efektif yang ditetapkan. Riwayat tagihan/pembayaran tidak dihapus ketika status berubah. Perubahan status dan identitas penting diaudit.

## 9. Keamanan, privasi, dan audit

NIK terenkripsi saat disimpan dan disamarkan pada UI/log/ekspor. Seksi Iuran/Operasional hanya dapat mengakses pelanggan pada wilayah tugas persis yang ditetapkan, dengan assignment wajib yang dikelola Ketua. Warga hanya dapat mengakses profil pelanggan yang tertaut pada akunnya sendiri. Seksi Penyuluhan dapat membaca data pelanggan lintas wilayah sesuai kebutuhan pengelolaan peserta kegiatan. Pelindung baca saja. Warga tidak dapat membuka modul admin.

## 10. Relasi modul

Relasi utama: wilayah, kategori, akun warga, tagihan, pembayaran, keluhan, pengangkutan/publikasi.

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

Tidak ada duplikasi NIK/telepon/email; nomor pelanggan permanen; scope wilayah ditegakkan di server; Warga hanya melihat pelanggan tertaut; role baca tidak dapat mutasi; perubahan status tidak menghilangkan histori; data sensitif tersamarkan.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
