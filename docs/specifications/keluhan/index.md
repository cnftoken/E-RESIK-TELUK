# Spesifikasi Halaman: Keluhan Warga

## 1. Identitas

- **Nama:** Keluhan Warga
- **Route utama:** `/keluhan`
- **Modul:** keluhan
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Menerima tiket warga, mengarahkan ke bagian yang tepat, dan melacak penyelesaian.

## 3. Aktor dan hak akses

Warga membuat/melihat milik sendiri; Sekretaris memproses administrasi umum sesuai tugas; Seksi Iuran hanya keluhan tagihan/pembayaran; Seksi Operasional hanya keluhan pengangkutan/kebersihan; Ketua mengawasi.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Daftar petugas: nomor tiket, tanggal, pelapor, judul, kategori, wilayah, status, prioritas. Warga hanya melihat tiket miliknya. Detail: deskripsi, kronologi, penanggung jawab, catatan tindak lanjut, histori status.

## 5. Pencarian, filter, dan navigasi data

Cari nomor/judul; filter status, kategori, tanggal, wilayah, prioritas. Filter dan hasil mengikuti role dan scope; warga tidak dapat mencari tiket orang lain.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Warga buat tiket dan lihat status. Petugas berwenang mengklasifikasi, menetapkan penanggung jawab, mengubah status, menambah catatan, menyelesaikan/menolak dengan alasan. Keluhan salah kategori diteruskan, bukan diproses oleh role yang tidak berwenang.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Form warga: judul, deskripsi, dan kategori. Tindak lanjut: status dan catatan; pelaku tindakan diambil dari sesi server, bukan nilai kiriman browser. Petugas yang menerima tiket salah kategori meneruskannya ke kategori yang tepat; forwarding mengembalikan tiket ke status baru dan mencatat kategori lama/baru pada audit.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Status: baru, diproses, selesai, ditolak. Transisi baru menjadi diproses/ditolak; diproses dapat tetap diproses, selesai, atau ditolak; status terminal tidak dapat diubah. Penyelesaian/penolakan wajib disertai catatan. Setiap transisi menyimpan pelaku/waktu/catatan. Kategori disimpan sebagai data terstruktur: `tagihan_pembayaran`, `pengangkutan_kebersihan`, `umum_administrasi`. Routing role mengikuti kategori: Seksi Iuran hanya kategori tagihan/pembayaran, Seksi Operasional hanya pengangkutan/kebersihan, Sekretaris hanya umum/administrasi, dan Ketua dapat menangani seluruh kategori. Kategori dan wilayah diperiksa pada query serta server action; UI tidak menjadi batas keamanan. SLA dan prioritas numerik adalah **Perlu keputusan bisnis**.

## 9. Keamanan, privasi, dan audit

Warga hanya tiket milik sendiri; Seksi Iuran hanya jenis tagihan/pembayaran di wilayah tugas; Seksi Operasional hanya operasional di wilayah tugas; role umum tidak boleh otomatis melihat seluruh jenis. Data pribadi dibatasi dan audit seluruh perubahan.

## 10. Relasi modul

Relasi: pelanggan, pembayaran/tagihan, operasional, wilayah, laporan, portal warga.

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

Warga tidak dapat membaca tiket lain; role hanya menangani kategori yang menjadi tanggung jawab; transisi status dan catatan terlacak; salah rute dapat diteruskan.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
