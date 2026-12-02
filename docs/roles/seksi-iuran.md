# Role: Seksi Iuran

## 1. Identitas role

- **Kode role:** `seksi_iuran`
- **Nama tampilan:** Seksi Iuran
- **Tujuan aktual:** pelaksanaan operasional penagihan retribusi, pencatatan pembayaran, dan pengajuan setoran.
- **Karakter akses:** petugas lapangan/penagihan dengan cakupan wilayah bila akun memiliki `wilayahId`.

## 2. Permission eksplisit

| Permission         | Fungsi                    |
| ------------------ | ------------------------- |
| `dashboard.baca`   | Membaca dashboard.        |
| `pelanggan.baca`   | Membaca data pelanggan.   |
| `tarif.baca`       | Membaca tarif.            |
| `pembayaran.baca`  | Membaca pembayaran.       |
| `tagihan.baca`     | Membaca tagihan.          |
| `tunggakan.baca`   | Membaca tunggakan.        |
| `tagihan.generate` | Membuat/generate tagihan. |
| `pembayaran.catat` | Mencatat pembayaran.      |
| `setoran.ajukan`   | Mengajukan setoran.       |
| `keluhan.proses`   | Memproses keluhan.        |
| `laporan.baca`     | Membaca laporan.          |

Total: 11 permission.

## 3. Modul dan fungsi

- **Dashboard:** melihat ringkasan. Dashboard mengenali Seksi Iuran sebagai petugas lapangan dan dapat menerapkan cakupan wilayah sesuai data akun.
- **Pelanggan:** membaca data pelanggan. Tidak memiliki permission perubahan pelanggan.
- **Tarif:** membaca tarif yang menjadi referensi penagihan.
- **Tagihan:** membaca dan menjalankan generate tagihan. Tidak memiliki permission menerbitkan atau membatalkan tagihan.
- **Pembayaran:** membaca dan mencatat pembayaran yang diterima.
- **Tunggakan:** membaca data tunggakan untuk kegiatan penagihan.
- **Setoran:** memilih pembayaran yang menjadi setoran dan mengajukan setoran untuk diverifikasi Bendahara.
- **Keluhan:** memproses keluhan sesuai permission.
- **Laporan:** membaca laporan.

## 4. Menu sidebar aktual

- Dashboard
- Pelanggan
- Wilayah (lihat saja)
- Kategori (lihat saja)
- Tarif
- Tagihan
- Pembayaran
- Tunggakan
- Setoran
- Keluhan
- Laporan

## 5. Cakupan wilayah

Helper `getUserWilayahId` dan `getWilayahFilter` mengembalikan `wilayahId` akun untuk Seksi Iuran dan Seksi Operasional. Filter ini bergantung pada implementasi tiap query/service; akun tanpa wilayah menghasilkan nilai null. Jangan menyimpulkan semua query otomatis dibatasi wilayah tanpa memeriksa service terkait.

## 6. Batasan

Tidak memiliki permission mengubah pelanggan atau mengelola wilayah/kategori (akses hanya baca), mengusulkan/menyetujui tarif, menerbitkan/membatalkan tagihan, membatalkan atau menyetujui pembatalan pembayaran, memverifikasi setoran, menulis kas, menutup/membuka periode, mengelola pengangkutan/penyuluhan/pengumuman, mengelola pengguna/pengaturan, atau membaca audit log.

## 7. Alur setoran

Petugas mengajukan setoran berdasarkan pembayaran yang dikumpulkan. Bendahara memiliki permission verifikasi. Status dan rincian setoran dipertahankan agar rekonsiliasi dapat diperiksa.

## 8. Sumber implementasi

- `src/lib/domain/index.ts` — `ROLE_PERMISSIONS[UserRole.SEKSI_IURAN]`.
- `src/server/auth/page-access.ts` — filter wilayah petugas.
- `src/server/actions/tagihan.ts`, `pembayaran.ts`, `setoran.ts`, `keluhan.ts`.
