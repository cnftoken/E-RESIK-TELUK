# Spesifikasi Halaman: Tarif Retribusi

## 1. Identitas

- **Nama:** Tarif Retribusi
- **Route utama:** `/tarif`
- **Modul:** tarif
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Mengatur nominal retribusi per kategori dan masa berlaku dengan alur usulan/persetujuan.

## 3. Aktor dan hak akses

Bendahara menjadi pengusul rutin; Ketua menjadi approver. Ketua dapat mengambil alih pembuatan/pengajuan usulan bila diperlukan, tetapi pemisahan tugas tetap wajib: Ketua yang mengusulkan tidak boleh menyetujui atau menolak usulannya sendiri. Usulan Ketua hanya dapat diputuskan oleh akun Ketua lain. Role terkait membaca sesuai permission.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Daftar: kode/nama tarif, kategori, nominal rupiah, tanggal mulai/akhir, status, pengusul, pemberi keputusan. Detail menampilkan histori perubahan dan alasan.

## 5. Pencarian, filter, dan navigasi data

Cari kode/kategori; filter status, masa berlaku, kategori; sorting nominal/tanggal; pagination.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Bendahara membuat/mengubah usulan dan mengirimkannya kepada Ketua. Ketua dapat mengambil alih pembuatan usulan, tetapi hanya Ketua lain yang dapat menyetujui atau menolaknya. Setelah disetujui, tarif aktif otomatis dipakai untuk generate tagihan baru sesuai tanggal berlaku. Tidak ada tahapan review tambahan untuk usulan tarif.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Form: kategori, nominal rupiah integer positif, berlaku mulai, berlaku sampai opsional, alasan/perubahan. Validasi rentang tanggal, kategori aktif, tidak ada rentang tumpang tindih yang melanggar kebijakan, dan alasan untuk perubahan.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Status: draft, menunggu persetujuan Ketua, disetujui, ditolak, tidak aktif. Bendahara cukup mengajukan usulan; Ketua menjadi satu-satunya approver. Hanya tarif disetujui dan berlaku yang dapat dipakai generate tagihan. Keputusan menyimpan aktor, waktu, alasan. Tarif yang sudah dipakai tagihan tidak diubah retroaktif; perubahan membuat versi/rentang baru.

## 9. Keamanan, privasi, dan audit

Bendahara tidak dapat menyetujui tarif; Ketua menjadi approver. Pengusul tidak boleh menyetujui/menolak usulannya sendiri. Seksi Iuran hanya baca dan tidak boleh mengusulkan/mengubah. Audit seluruh usulan dan keputusan.

## 10. Relasi modul

Relasi: kategori, tagihan, laporan, pengaturan periode.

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

Generate tagihan hanya memakai tarif disetujui yang valid; tidak ada perubahan retroaktif; persetujuan Ketua tercatat; konflik masa berlaku ditolak.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
