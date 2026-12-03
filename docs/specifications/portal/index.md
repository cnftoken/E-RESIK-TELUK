# Spesifikasi Halaman: Portal Warga

## 1. Identitas

- **Nama:** Portal Warga
- **Route utama:** `/portal`
- **Modul:** portal
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Memberikan akses mandiri ke informasi pelanggan yang tertaut dengan akun warga.

## 3. Aktor dan hak akses

Warga yang login dan memiliki relasi pelanggan.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Portal juga menampilkan status layanan pelanggan (menunggu aktivasi, aktif, ditangguhkan, nonaktif, atau pindah), tanggal mulai layanan, dan tanggal mulai penagihan. Informasi tersebut hanya berasal dari pelanggan yang tertaut pada akun Warga.

Profil ringkas: nomor pelanggan, nama, alamat, wilayah, kategori, status. Ringkasan tagihan belum lunas, riwayat tagihan, pembayaran/kuitansi, pengangkutan yang dipublikasikan untuk wilayah, kegiatan publik, pengumuman aktif yang cocok dengan target, dan tiket keluhan milik sendiri.

## 5. Pencarian, filter, dan navigasi data

Filter riwayat tagihan/pembayaran berdasarkan periode dan status. Pencarian hanya pada data milik sendiri; tidak ada filter ID pelanggan bebas.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Lihat detail tagihan; buka kuitansi; lihat detail pembayaran; buat keluhan; lihat status keluhan; buka informasi jadwal/kegiatan/pengumuman. Warga tidak dapat mengubah data master atau status keuangan.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Profil harus diturunkan dari relasi akun-user ke pelanggan, bukan ID dari query string. Semua data harus dibatasi pada pelanggan tertaut. Akun tanpa relasi menampilkan instruksi menghubungi pengurus tanpa membocorkan data pelanggan lain.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Tagihan: draft/terbit/sebagian/lunas/dibatalkan sesuai visibilitas. Keluhan: baru/diproses/selesai/ditolak. Konten publik hanya tampil jika dipublikasikan, aktif, belum kedaluwarsa, dan target cocok.

## 9. Keamanan, privasi, dan audit

Akun warga dibuat bersama data pelanggan saat registrasi. Penautan manual tidak tersedia kecuali alur koreksi administratif terkontrol yang disetujui kemudian. Reset password melalui administrator setelah verifikasi identitas.

## 10. Relasi modul

Warga hanya melihat satu pelanggan tertaut; mengganti parameter URL tidak membuka pelanggan lain; hanya konten publik yang aktif tampil; warga dapat membuat dan melihat keluhan sendiri; empty/error state jelas.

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

undefined

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
