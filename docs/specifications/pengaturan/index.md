# Spesifikasi Halaman: Pengaturan Sistem

## 1. Identitas

- **Nama:** Pengaturan Sistem
- **Route utama:** `/settings`
- **Modul:** pengaturan
- **Jenis dokumen:** spesifikasi fungsional normatif untuk implementasi.

## 2. Tujuan

Mengelola parameter organisasi dan operasional yang memengaruhi proses baru, tanpa mengubah snapshot transaksi historis.

## 3. Aktor dan hak akses

Ketua; Bendahara hanya bagian pengaturan yang secara eksplisit diberikan; Sekretaris sesuai kewenangan final.

Akses final harus mengikuti permission eksplisit dan guard server. Ketua menggunakan `pengaturan.ubah` untuk seluruh kelompok. Sekretaris hanya menggunakan `pengaturan.admin.ubah` untuk identitas organisasi, kop surat, dan penanda tangan. Bendahara hanya menggunakan `pengaturan.keuangan.ubah` untuk jatuh tempo, denda, rekening, dan ambang persetujuan. Permission tidak dapat saling menggantikan; akses yang tidak disebutkan ditolak.

## 4. Ringkasan tampilan dan data

Kelompok: identitas organisasi, zona waktu, periode tagihan, jatuh tempo, format nomor dokumen, parameter kuitansi, konfigurasi operasional. Hanya tampilkan kelompok yang diizinkan: kelompok administratif untuk Sekretaris, kelompok keuangan untuk Bendahara, dan seluruh kelompok untuk Ketua.

## 5. Pencarian, filter, dan navigasi data

Tidak diperlukan pencarian kompleks; kelompok pengaturan dapat difilter/tab. Riwayat perubahan dapat ditampilkan.

Semua filter diterapkan di server. Pagination harus stabil dan tidak boleh memuat seluruh dataset ke browser. Filter tidak boleh menghapus batas akses role, pemilik, atau wilayah.

## 6. Tombol dan tindakan

Lihat nilai; ubah nilai; simpan; pulihkan nilai default hanya bila diizinkan; pratinjau dampak perubahan. Perubahan sensitif meminta konfirmasi dan alasan.

Setiap tombol hanya ditampilkan untuk aktor yang berhak, tetapi setiap operasi tetap memeriksa ulang sesi, permission, scope, status entitas, dan validasi pada server. Tampilkan konfirmasi untuk aksi destruktif/berdampak keuangan; jangan menyediakan penghapusan historis tanpa jejak.

## 7. Formulir dan validasi

Field mengikuti tipe konfigurasi: teks, tanggal, integer, boolean, pilihan enum. Validasi tipe/rentang/format dan dependensi. Secret tidak ditampilkan ulang; hanya dapat diganti melalui input khusus.

Validasi client memberikan umpan balik awal. Validasi server adalah sumber kebenaran dan harus menghasilkan pesan yang dapat dipahami tanpa membocorkan detail internal.

## 8. Aturan bisnis dan alur

Perubahan pengaturan berlaku untuk proses baru. Snapshot pengaturan pada tagihan/kuitansi yang telah diterbitkan tidak berubah. Pengaturan yang memengaruhi periode berjalan harus memberi peringatan dampak dan memerlukan aturan persetujuan yang jelas.

## 9. Keamanan, privasi, dan audit

Ketua memiliki kewenangan tertinggi. Permission administratif dan keuangan dipisahkan dan ditegakkan kembali pada server action; mengirim field di luar kelompok yang diizinkan tidak boleh mengubah nilainya. Secret tidak pernah dikembalikan ke client/log. Audit before/after tanpa menyimpan secret mentah.

## 10. Relasi modul

Relasi: tagihan, tarif, kas/periode, kuitansi, organisasi, audit.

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

Role hanya mengubah kelompok yang diizinkan; nilai invalid ditolak; snapshot historis tidak berubah; secret tidak bocor; perubahan tercatat dengan aktor/waktu/alasan.

Tambahan wajib:

- Uji role yang diizinkan dan role yang ditolak, termasuk akses langsung ke URL/action.
- Uji scope wilayah dan kepemilikan data dengan manipulasi parameter.
- Uji validasi, status transisi, operasi duplikat, dan kondisi konkurensi.
- Uji loading, empty, error, sukses, dan akses tanpa sesi.
- Pastikan seluruh perubahan penting memiliki audit trail dan tidak mencatat secret/data sensitif mentah.

## 13. Ketentuan perubahan spesifikasi

Perubahan aturan bisnis harus direview dan dicatat sebelum implementasi. Perubahan implementasi yang menyimpang dari dokumen ini harus dianggap sebagai gap, bukan otomatis mengubah spesifikasi. Aturan yang ditandai **Perlu keputusan bisnis** tidak boleh diputuskan diam-diam oleh implementer.
