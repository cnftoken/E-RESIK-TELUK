# Spesifikasi Halaman: Audit Aktivitas

## 1. Identitas

- **Nama:** Audit Aktivitas
- **Route utama:** `/audit`
- **Modul:** audit
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Menyediakan jejak aktivitas penting untuk pengawasan, investigasi, dan akuntabilitas.

## 3. Aktor dan hak akses

Ketua dan Pelindung sesuai permission audit.baca; akses lain ditolak.

Akses final harus mengikuti permission eksplisit dan guard server. Daftar role di atas menjelaskan kebutuhan bisnis, bukan pengganti matriks permission. Bila matriks teknis belum memiliki permission yang diperlukan, tambahkan permission dan pengujian RBAC sebelum fitur diaktifkan. Akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Daftar: waktu, aktor, role, aksi, modul/entitas, ID entitas, hasil, ringkasan perubahan. Detail: before/after yang telah disanitasi, alasan, correlation/request ID bila tersedia.

## 5. Pencarian, filter, dan navigasi data

Filter tanggal, aktor, role, aksi, modul, entitas; pencarian ID; sorting terbaru; pagination server-side.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Lihat daftar dan detail dengan `audit.baca`; ekspor CSV hanya dengan permission terpisah `audit.ekspor`. Permission baca tidak otomatis memberikan hak ekspor. Tidak ada edit/delete/restore audit log.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Filter divalidasi; detail sensitif disamarkan; payload before/after dibatasi ukuran dan field yang diizinkan. Jangan merekam password, token, secret, NIK plaintext, atau data autentikasi.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Audit bersifat append-only dan tidak dapat diubah/dihapus melalui UI/API aplikasi. Kegagalan pencatatan audit pada mutasi kritis harus menggagalkan transaksi atau mengikuti kebijakan fail-closed yang ditetapkan.

## 9. Keamanan, privasi, dan audit

Akses hanya baca. Pembatasan audit tidak boleh dihindari dengan endpoint alternatif. Audit mencatat siapa melakukan apa, kapan, pada entitas mana, hasil, alasan, dan perubahan aman.

## 10. Relasi modul

Sumber: semua modul, autentikasi, pengguna, pengaturan, ekspor. Audit tidak menjadi tempat menyimpan salinan data pribadi penuh.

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

Role tanpa audit permission ditolak; tidak ada mutasi audit; data rahasia tersanitasi; filter/pagination benar; mutasi kritis memiliki jejak aktor dan waktu.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
