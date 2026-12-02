# Spesifikasi Halaman: Kas Organisasi

## 1. Identitas
- **Nama:** Kas Organisasi
- **Route utama:** `/kas`
- **Modul:** kas
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan
Mencatat pembukuan penerimaan dan pengeluaran organisasi per periode.

## 3. Aktor dan hak akses
Bendahara mengelola; Ketua mengawasi/membuka periode sesuai permission; Pelindung baca.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data
Daftar buku kas: periode, saldo awal, total masuk, total keluar, saldo akhir, status. Detail: jurnal transaksi, sumber, kategori, referensi, pencatat, waktu.

## 5. Pencarian, filter, dan navigasi data
Filter periode, jenis transaksi, kategori; pencarian nomor/referensi; sorting tanggal; pagination.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan
Buka buku kas/periode; catat kas masuk/keluar; lihat detail; tutup periode; buka kembali hanya role berwenang dengan alasan dan audit.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi
Form transaksi: tanggal, jenis masuk/keluar, kategori, uraian, nominal rupiah positif, referensi opsional, lampiran jika kebijakan mensyaratkan. Validasi periode terbuka, saldo/aturan pengeluaran, kategori aktif, nominal integer, dan referensi unik bila diwajibkan.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur
Pembayaran pelanggan dan setoran bukan transaksi kas manual duplikat. Penutupan menghitung setoran diverifikasi menggunakan nominal fisik yang disetor dan transaksi manual; ditolak jika masih ada setoran menunggu verifikasi. Buku kas ditutup tidak menerima mutasi kecuali dibuka kembali secara resmi.

## 9. Keamanan, privasi, dan audit
Bendahara melakukan pencatatan; Ketua memiliki kewenangan pengawasan dan pembukaan sesuai matriks final. Batas persetujuan pengeluaran nominal adalah **Perlu keputusan bisnis**. Tidak boleh menghapus jurnal; koreksi menggunakan jurnal pembalik/penyesuaian.

## 10. Relasi modul
Relasi: setoran, pembayaran, periode, laporan, audit, pengaturan.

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
Saldo akhir dapat direkonsiliasi dari jurnal; penutupan menolak setoran pending; buku tertutup terkunci; pembukaan ulang dan koreksi tercatat.

Tambahan wajib:
- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi
Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
