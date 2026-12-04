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

Bendahara mencatat pemasukan manual non-iuran, melihat buku kas, dan menutup periode. Seluruh pengeluaran baru—operasional, gaji/honor, dan lainnya—wajib dicatat melalui modul Keuangan (/keuangan) yang hanya dapat diakses Bendahara. Pengeluaran historis pada jurnal kas tetap dipertahankan. Ketua melihat ringkasan dan memberikan persetujuan hanya untuk pengeluaran khusus di atas batas nominal organisasi. Pengeluaran rutin dalam anggaran tidak memerlukan approval Ketua. Tidak ada tahap approval tambahan untuk setiap transaksi rutin.

## 7. Formulir dan validasi

Form pemasukan manual: jenis pemasukan, nominal rupiah positif, dan keterangan. Pengeluaran tidak dicatat dari form Buku Kas; gunakan form pada modul Keuangan. Validasi periode terbuka, saldo/aturan pengeluaran, kategori aktif, nominal integer, dan referensi unik bila diwajibkan.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Bendahara mencatat pengeluaran rutin melalui modul Keuangan selama sesuai anggaran dan batas kewenangan; transaksi langsung masuk buku kas. Jika pengeluaran khusus melewati ambang nominal yang ditetapkan, Bendahara mengajukan persetujuan Ketua sebelum realisasi. Ambang nominal dan definisi pengeluaran khusus adalah **Perlu keputusan bisnis**. Penerimaan pembayaran warga dicatat di modul Pembayaran oleh Seksi Iuran dan setoran yang divalidasi dan dikonfirmasi Bendahara menjadi dasar rekonsiliasi kas; jangan membuat transaksi kas masuk manual yang menduplikasi sumber tersebut. Penutupan periode memeriksa setoran yang diajukan/berselisih; item tertunda tetap terlihat dan diberi catatan, tidak disembunyikan. Buku kas tertutup tidak menerima mutasi kecuali dibuka kembali oleh role berwenang dengan alasan.

## 9. Keamanan, privasi, dan audit

Bendahara berwenang mencatat dan merealisasikan pengeluaran rutin sesuai anggaran tanpa meminta persetujuan per transaksi. Persetujuan Ketua hanya untuk pengeluaran khusus di atas ambang nominal yang ditetapkan (**Perlu keputusan bisnis**). Ketua mengawasi dan menangani persetujuan tersebut serta pembukaan periode sesuai kewenangan. Tidak boleh menghapus jurnal; koreksi menggunakan jurnal pembalik/penyesuaian.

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

Saldo akhir dapat direkonsiliasi dari jurnal dan setoran; pemasukan manual non-iuran dapat dicatat di Kas; pengeluaran rutin dalam anggaran dicatat melalui modul Keuangan tanpa approval; pengeluaran khusus di atas ambang tidak dapat direalisasikan sebelum persetujuan Ketua; item setoran tertunda/selisih terlihat pada penutupan; buku tertutup terkunci; pembukaan ulang dan koreksi tercatat.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.


## 14. Kebijakan akun kas dan rekonsiliasi yang disepakati

- Saldo organisasi dipisahkan per akun: Kas Tunai, Rekening Bank, dan Dompet Digital. Akun tambahan dapat dibuat sesuai kebutuhan.
- Transfer antar-akun harus mencatat akun sumber dan tujuan dengan nominal seimbang; transfer bukan pemasukan atau pengeluaran organisasi.
- Rekonsiliasi dilakukan per akun/periode dan mencatat saldo sistem, saldo aktual, selisih, alasan, dan bukti.
- Bendahara mengajukan penyesuaian. Ketua menyetujui/menolak/meminta revisi. Saldo hanya berubah melalui jurnal penyesuaian setelah persetujuan.
- Jurnal lama tidak diubah atau dihapus.

**Status implementasi:** modul saat ini masih menggunakan satu buku kas per periode. Akun multi-sumber, transfer antar-akun, dan approval rekonsiliasi belum aktif.
