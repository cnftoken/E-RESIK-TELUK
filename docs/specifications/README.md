# Spesifikasi Fungsional Halaman E-RESIK Teluk

Dokumen dalam folder ini adalah **acuan normatif untuk implementasi berikutnya**. Isi dokumen menetapkan perilaku yang wajib dibangun; bukan laporan tentang apa yang sudah tersedia di source code. Jika implementasi belum sesuai, implementasi yang harus diselaraskan dengan spesifikasi setelah keputusan bisnis disahkan.

## Cakupan

| Halaman/modul      | Dokumen                                 |
| ------------------ | --------------------------------------- |
| Dashboard pengurus | [dashboard](./dashboard/index.md)       |
| Portal warga       | [portal](./portal/index.md)             |
| Pelanggan          | [pelanggan](./pelanggan/index.md)       |
| Wilayah            | [wilayah](./wilayah/index.md)           |
| Kategori pelanggan | [kategori](./kategori/index.md)         |
| Tarif              | [tarif](./tarif/index.md)               |
| Tagihan            | [tagihan](./tagihan/index.md)           |
| Pembayaran         | [pembayaran](./pembayaran/index.md)     |
| Tunggakan          | [tunggakan](./tunggakan/index.md)       |
| Setoran            | [setoran](./setoran/index.md)           |
| Kas                | [kas](./kas/index.md)                   |
| Keuangan           | [keuangan](./keuangan/index.md)         |
| Keluhan            | [keluhan](./keluhan/index.md)           |
| Pengangkutan       | [pengangkutan](./pengangkutan/index.md) |
| Penyuluhan         | [penyuluhan](./penyuluhan/index.md)     |
| Pengumuman         | [pengumuman](./pengumuman/index.md)     |
| Laporan            | [laporan](./laporan/index.md)           |
| Pengguna           | [pengguna](./pengguna/index.md)         |
| Pengaturan         | [pengaturan](./pengaturan/index.md)     |
| Audit              | [audit](./audit/index.md)               |

## Prinsip implementasi lintas halaman

1. **Server sebagai batas keamanan.** Setiap halaman, query, server action, API, ekspor, dan unduhan wajib memeriksa sesi, permission, kepemilikan data, dan cakupan wilayah di server. Menyembunyikan menu/tombol bukan otorisasi.
2. **Deny by default.** Role atau pengguna tanpa permission eksplisit ditolak. Seksi Iuran dan Seksi Operasional wajib memiliki wilayah tugas valid; wilayah kosong tidak boleh menjadi akses semua wilayah.
3. **Pemisahan role dan tugas.** Delapan role domain: Pelindung, Ketua, Sekretaris, Bendahara, Seksi Iuran, Seksi Operasional, Seksi Penyuluhan, dan Warga. Warga hanya mengakses data yang tertaut ke akunnya.
4. **Transaksi keuangan tidak dihapus diam-diam.** Pembatalan/koreksi memakai mekanisme pembalikan atau penyesuaian yang mempertahankan transaksi asal, alasan, pelaku, persetujuan, waktu, dan dampak ledger.
5. **Audit trail.** Perubahan data penting mencatat aktor, waktu, entitas, tindakan, nilai sebelum/sesudah yang aman, dan alasan bila diwajibkan. Audit bersifat append-only.
6. **Validasi server.** Validasi input harus mencakup tipe, panjang, format, rentang, relasi, status entitas, dan aturan bisnis. UI boleh membantu, tetapi server adalah sumber validasi final.
7. **Status eksplisit.** Transisi status hanya melalui alur yang ditentukan. Status tidak boleh dimanipulasi dengan update bebas.
8. **Privasi.** NIK dan data pribadi sensitif tidak boleh tampil utuh pada daftar, log, notifikasi, atau ekspor yang tidak berwenang. NIK disimpan terenkripsi.
9. **Waktu dan mata uang.** Waktu operasional menggunakan Asia/Jakarta (WIB). Nilai rupiah disimpan sebagai integer satuan rupiah, bukan floating point.
10. **Kondisi UI wajib.** Setiap halaman menangani loading, error, empty state, data state, validasi form, sukses, dan kegagalan aksi. Aksi berulang harus aman dari duplikasi.
11. **Tidak ada penghapusan historis untuk menutupi jejak.** Data yang sudah direferensikan transaksi atau kegiatan historis dinonaktifkan/diarsipkan, bukan dihapus secara destruktif.
12. **Akses menu bukan akses data.** Hak buka halaman, hak baca, dan hak mutasi merupakan pemeriksaan yang berbeda.

## Format spesifikasi setiap halaman

Setiap dokumen menetapkan identitas dan route, tujuan, aktor/akses, ringkasan UI, kolom dan filter, tindakan, formulir, alur bisnis, validasi, status, keamanan/audit, relasi modul, dan kriteria penerimaan. Field yang belum menjadi keputusan bisnis ditandai **Perlu keputusan bisnis**; implementer tidak boleh menebak lalu menganggapnya sebagai aturan final.

## Role dan batas utama

- **Pelindung:** pemantauan baca sesuai permission; tidak melakukan mutasi.
- **Ketua:** otoritas organisasi lintas wilayah dan modul, termasuk persetujuan yang ditetapkan.
- **Sekretaris:** administrasi organisasi, pelanggan, wilayah, kategori, pengguna sesuai batas delegasi, keluhan, pengumuman, dan laporan.
- **Bendahara:** pembukuan keuangan, pemeriksaan rekap pembayaran, konfirmasi setoran, pengelolaan pengeluaran operasional dan gaji/honor melalui modul Keuangan, usulan tarif, dan laporan. Modul `/keuangan` hanya dapat diakses Bendahara; Ketua dan role lain tidak memiliki permission modul tersebut.
- **Seksi Iuran:** penagihan, pencatatan pembayaran warga, dan pengajuan setoran di wilayah tugas; tidak mengubah tarif, memverifikasi setoran sendiri, atau menyetujui pembatalan pembayaran.
- **Seksi Operasional:** jadwal/rute/realisasi/kendala/aset dan keluhan operasional di wilayah tugas.
- **Seksi Penyuluhan:** kegiatan penyuluhan, peserta, dokumentasi, dan pengumuman.
- **Warga:** portal dan keluhan milik sendiri; tidak memiliki akses administrasi.

Matriks permission aktual di `src/lib/domain/index.ts` adalah titik awal teknis, bukan alasan untuk mengurangi kewenangan bisnis yang sudah ditetapkan. Ketika implementasi dilakukan, permission, guard halaman, server action/service, navigasi, pengujian RBAC, dan dokumentasi role harus diselaraskan bersama.

## Keputusan bisnis yang perlu disahkan sebelum implementasi terkait

- Definisi kalender/periode tagihan, jatuh tempo default, denda, dan kebijakan prorata.
- Kebijakan tarif untuk perubahan di tengah periode dan kategori tanpa tarif berlaku.
- Batas toleransi/penanganan selisih setoran serta prosedur eskalasinya.
- Kategori pengeluaran kas dan batas nominal pengeluaran khusus yang memerlukan persetujuan Ketua.
- Aturan penugasan petugas lapangan dan siapa yang berhak mengonfirmasi realisasi.
- SLA keluhan, aturan prioritas, dan batas waktu penyelesaian.
- Data/indikator final setiap jenis laporan dan siapa yang boleh melihat data identitas.
- Konfigurasi organisasi yang dapat diubah, nilai default, dan dampaknya pada transaksi baru.
- Retensi data dan kebijakan ekspor/arsip sesuai ketentuan organisasi.

## Ketetapan alur keuangan yang berlaku lintas modul

1. **Validasi pembayaran pelanggan adalah tanggung jawab Seksi Iuran.** Sebelum mencatat, Seksi Iuran memastikan pelanggan dan tagihan/periode benar, memeriksa sisa tagihan dan nominal, serta memastikan uang benar-benar diterima. Setelah itu pembayaran langsung tercatat pada tagihan/ledger dan kuitansi.
2. **Validasi setoran adalah tanggung jawab Bendahara.** Bendahara tidak memvalidasi atau menyetujui pembayaran pelanggan satu per satu. Bendahara memeriksa rekap pembayaran yang sudah dicatat Seksi Iuran dan mencocokkannya dengan uang fisik yang diserahkan.
3. Seksi Iuran mengajukan setoran harian atau setelah sesi penagihan. Bendahara mengonfirmasi setoran jika jumlah cocok atau mencatat selisih dan keterangannya untuk ditindaklanjuti.
4. Bendahara mencatat pengeluaran rutin secara langsung selama sesuai anggaran dan batas kewenangan. Hanya pengeluaran khusus di atas ambang yang ditetapkan organisasi yang memerlukan persetujuan Ketua. Ambang nominal masih **Perlu keputusan bisnis**.
5. Bendahara mengusulkan tarif; Ketua menyetujui atau menolak. Tarif berlaku untuk tagihan baru sesuai tanggal efektif dan tidak mengubah tagihan historis.
6. Pembatalan pembayaran memerlukan alasan dan persetujuan Ketua. Setelah disetujui, pembalikan dilakukan melalui mekanisme tercatat; transaksi asal tidak dihapus.
7. Penutupan periode dilakukan setelah rekap dan setoran diperiksa. Item berselisih atau tertunda harus tetap terlihat beserta status dan alasannya; tidak perlu membuat tahapan persetujuan tambahan untuk transaksi rutin.

## Kriteria penerimaan keseluruhan

- Setiap route hanya dapat dibuka oleh role yang diizinkan.
- Pengujian membuktikan akses lintas wilayah dan lintas pemilik ditolak.
- Setiap mutasi memiliki validasi server dan audit trail.
- Transaksi keuangan konsisten setelah pembayaran, pembatalan, setoran, rekonsiliasi, dan penutupan periode.
- Status dan transisi diuji untuk jalur berhasil maupun ditolak.
- Seluruh halaman memiliki state loading, error, kosong, sukses, dan kegagalan.
- Tidak ada data sensitif bocor melalui UI, log, laporan, atau file unduhan.
