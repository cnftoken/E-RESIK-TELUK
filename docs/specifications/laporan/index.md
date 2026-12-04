# Spesifikasi Halaman: Laporan & Ekspor

## 1. Identitas

- **Nama:** Laporan & Ekspor
- **Route utama:** `/laporan`
- **Modul:** laporan
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Menyajikan laporan administrasi, keuangan, dan operasional serta ekspor terkontrol.

## 3. Aktor dan hak akses

Role dengan laporan.baca; jenis laporan dan kolom dibatasi sesuai kewenangan dan scope.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Katalog laporan: pelanggan, tagihan, pembayaran, tunggakan, setoran, kas, pengangkutan, keluhan, penyuluhan. Ringkasan total, tabel detail, periode, metadata pembuat dan waktu. Ringkasan keuangan Bendahara menampilkan total pembayaran yang dicatat Seksi Iuran, setoran diajukan/terkonfirmasi/berselisih, total pengeluaran, saldo kas, dan item yang perlu tindak lanjut.

## 5. Pencarian, filter, dan navigasi data

Filter tanggal/periode, wilayah, kategori, status, jenis laporan. Filter tidak boleh memperluas scope role. Sorting/pagination server-side.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Pilih laporan; jalankan; pratinjau; ekspor CSV/XLSX/PDF; pantau job ekspor besar; unduh hasil privat. Tidak ada mutasi data transaksi dari laporan.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Form parameter laporan sesuai jenis. Validasi rentang tanggal, filter wilayah, ukuran hasil, kolom sensitif, format ekspor. Ekspor <=10.000 baris langsung; lebih besar dibuat job persisten.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Job: berjalan, selesai, gagal. Rekap pembayaran berasal dari transaksi yang dicatat Seksi Iuran; rekap setoran menampilkan status dan selisih; laporan kas membedakan pengeluaran rutin dan pengeluaran khusus yang memerlukan persetujuan. File besar tersedia privat 24 jam; unduhan memerlukan sesi pemilik job, permission laporan, signature belum kedaluwarsa. Scheduler otomatis tidak diasumsikan aktif; pemrosesan sesuai mekanisme worker.

## 9. Keamanan, privasi, dan audit

Permission `laporan.baca` menjadi prasyarat untuk seluruh tampilan dan ekspor. Permission tersebut tidak berarti akses semua domain; setiap kelompok data mengikuti permission modul sumber:

- Pendapatan memerlukan akses baca tagihan dan pembayaran.
- Tunggakan dan penagihan memerlukan akses baca tunggakan.
- Pembayaran memerlukan akses baca pembayaran.
- Pelanggan memerlukan akses baca pelanggan.
- Setoran memerlukan akses pengajuan atau verifikasi setoran.
- Pengangkutan memerlukan akses tulis operasional.
- Penyuluhan memerlukan akses tulis penyuluhan.

Seksi Iuran dan Seksi Operasional dibatasi pada wilayah penugasan terkini yang dibaca dari database. Jika wilayah belum ditetapkan, laporan tidak mengembalikan data. Perubahan wilayah berlaku pada permintaan berikutnya tanpa bergantung pada salinan wilayah di sesi lama. Role lain tetap mengikuti permission modul masing-masing dan scope organisasi yang berlaku.

Akses laporan, ekspor, daftar job, status job, proses job, dan unduhan harus memeriksa status akun serta permission terkini di server. Worker ekspor wajib memeriksa ulang akses pemilik saat job diproses; job yang antre tidak mempertahankan akses yang sudah dicabut. Data NIK/kontak harus disamarkan kecuali ada kebutuhan dan otorisasi khusus. Audit pembuatan dan unduhan.

## 10. Relasi modul

Relasi seluruh modul sumber; job ekspor dan storage privat.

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

Angka laporan cocok query sumber; filter scope server-side; file tidak dapat diunduh pengguna lain; link kedaluwarsa ditolak; format CSV/XLSX/PDF valid; ekspor besar tidak memblokir request.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.


## 14. Pengesahan laporan keuangan bulanan

- Bendahara hanya dapat mengajukan laporan untuk buku kas berstatus `DITUTUP`.
- Snapshot tersimpan sebagai `laporan_keuangan_bulanan` pada antrean persetujuan dan memuat saldo awal, total pemasukan, total pengeluaran, saldo akhir, jumlah transaksi pengeluaran, waktu pengajuan, dan waktu penutupan.
- Sistem memeriksa invariant saldo sebelum pengajuan.
- Satu periode hanya boleh memiliki satu pengajuan aktif atau disahkan. Penolakan menyimpan alasan; pengajuan ulang mensyaratkan buku kas dibuka kembali, dikoreksi, dan ditutup ulang.
- Ketua mengesahkan melalui `/persetujuan`; sebelum menyetujui, sistem mengunci buku kas dan membandingkan status, waktu penutupan, serta total dengan snapshot.
- Pengesahan dan penolakan dicatat di audit log tanpa mengubah jurnal kas.


## 14. Pengesahan laporan keuangan bulanan

- Bendahara hanya dapat mengajukan laporan untuk buku kas berstatus `DITUTUP`.
- Snapshot tersimpan sebagai `laporan_keuangan_bulanan` pada antrean persetujuan dan memuat saldo awal, total pemasukan, total pengeluaran, saldo akhir, jumlah transaksi pengeluaran, waktu pengajuan, dan waktu penutupan.
- Sistem memeriksa invariant saldo sebelum pengajuan.
- Satu periode hanya boleh memiliki satu pengajuan aktif atau disahkan. Penolakan menyimpan alasan; pengajuan ulang mensyaratkan buku kas dibuka kembali, dikoreksi, dan ditutup ulang.
- Ketua mengesahkan melalui `/persetujuan`; sebelum menyetujui, sistem mengunci buku kas dan membandingkan status, waktu penutupan, serta total dengan snapshot.
- Pengesahan dan penolakan dicatat di audit log tanpa mengubah jurnal kas.
