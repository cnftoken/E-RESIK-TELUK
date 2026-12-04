# Spesifikasi Halaman: Tagihan

## 1. Identitas

- **Nama:** Tagihan
- **Route utama:** `/tagihan`
- **Modul:** tagihan
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Membuat, menerbitkan, memantau, dan mengelola kewajiban retribusi pelanggan.

## 3. Aktor dan hak akses

Ketua dapat mengambil alih generate, penerbitan, dan pembatalan sesuai permission; Sekretaris dan Bendahara membaca/memantau sesuai permission; Seksi Iuran melakukan generate sesuai permission dan scope wilayah; Pelindung membaca sesuai permission.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Daftar: nomor tagihan, pelanggan, periode, nominal, terbayar, sisa, jatuh tempo, status, wilayah. Detail: snapshot tarif/pengaturan, alokasi pembayaran, histori status, kuitansi.

## 5. Pencarian, filter, dan navigasi data

Cari nomor/nama pelanggan; filter periode, wilayah, kategori, status, jatuh tempo; sorting; pagination server-side. Scope wilayah wajib.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Generate tagihan; lihat draft; terbitkan oleh role berizin; lihat detail/kuitansi; batalkan hanya role berizin dengan alasan dan prosedur. Seksi Iuran melakukan generate pada wilayah tugas. Ketua dapat mengambil alih generate, penerbitan, dan pembatalan lintas wilayah atas identitasnya sendiri; Bendahara memantau hasil tagihan untuk rekonsiliasi, bukan menjadi pemeriksa/persetuju setiap tagihan.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Generate dan pembuatan draft hanya boleh memasukkan pelanggan dengan status administrasi aktif, status layanan aktif, serta tanggal mulai penagihan pada atau sebelum hari pertama periode tagihan. Tanggal mulai layanan dan tanggal mulai penagihan dikelola pada detail pelanggan, bukan di form tagihan. Tidak ada prorata otomatis: tanggal penagihan di tengah bulan membuat periode tagihan pertama menjadi bulan berikutnya.

Generate menerima periode dan filter opsional wilayah/kategori. Validasi periode, pelanggan aktif, kategori, tarif disetujui yang berlaku, dan idempotensi. Nomor tagihan unik. Draft/terbitkan memvalidasi ulang data dan snapshot nominal/jatuh tempo.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Status: draft, terbit, sebagian, lunas, dibatalkan. Cegah duplikasi pelanggan-periode. Saldo kredit dialokasikan otomatis FIFO ke tagihan terbuka berdasarkan jatuh tempo. Penerbitan menyimpan snapshot konfigurasi sehingga perubahan pengaturan tidak mengubah tagihan lama. Pembatalan harus mempertahankan histori dan membalik alokasi terkait secara konsisten.

## 9. Keamanan, privasi, dan audit

Seksi Iuran hanya wilayah assignment. Ketua tidak dibatasi wilayah. Role yang hanya baca tidak dapat generate/terbitkan/batalkan. Operasi massal harus atomik atau menghasilkan laporan sukses/gagal per item yang dapat ditelusuri.

## 10. Relasi modul

Relasi: pelanggan, kategori, tarif, pembayaran/ledger, tunggakan, laporan, portal warga.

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

Tidak ada duplikasi pelanggan-periode; hanya tarif valid; total dibayar/sisa konsisten ledger; snapshot tidak berubah; status dan pembatalan diaudit.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.


## 15. Pembatalan tagihan melalui maker-checker

- Seksi Iuran mengajukan pembatalan tagihan melalui detail tagihan dengan alasan minimal 5 karakter.
- Server membatasi pengajuan pada wilayah kerja petugas, status tagihan `TERBIT`, dan saldo dibayar nol.
- Permohonan disimpan pada `permintaan_persetujuan` jenis `tagihan_batal` beserta snapshot nomor tagihan, pelanggan, wilayah, periode, nominal, dan alasan.
- Ketua memutus melalui `/persetujuan`; pengaju tidak dapat menyetujui pengajuannya sendiri.
- Saat disetujui, server mengunci tagihan, memvalidasi ulang snapshot/status/pembayaran, membatalkan tagihan secara transaksional, memperbarui permintaan, dan menulis audit log.
- Penolakan wajib disertai alasan. Tagihan tidak dihapus secara fisik dan histori tetap tersedia.


Status implementasi pembatalan: alur maker-checker sudah aktif. Permission langsung `tagihan.batalkan` tidak diberikan kepada role operasional; Seksi Iuran menggunakan `tagihan.ajukan_batal` dan Ketua menggunakan `tagihan.setujui_batal`.
