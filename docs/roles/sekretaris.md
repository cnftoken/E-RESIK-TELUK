# Role: Sekretaris

## 1. Identitas role

- **Kode role:** `sekretaris`
- **Nama tampilan:** Sekretaris
- **Tujuan aktual:** administrasi data, pengguna, wilayah/kategori, keluhan, pengumuman, dan pembatalan tagihan sesuai permission.
- **Karakter akses:** administrasi operasional dengan delegasi pengelolaan pengguna yang terbatas.

## 2. Permission eksplisit

| Permission         | Fungsi                                     |
| ------------------ | ------------------------------------------ |
| `dashboard.baca`   | Membaca dashboard.                         |
| `pelanggan.baca`   | Membaca pelanggan.                         |
| `tarif.baca`       | Membaca tarif.                             |
| `pembayaran.baca`  | Membaca pembayaran.                        |
| `tagihan.baca`     | Membaca tagihan.                           |
| `tunggakan.baca`   | Membaca tunggakan.                         |
| `pelanggan.ubah`   | Mengubah/mengelola data pelanggan.         |
| `wilayah.kelola`   | Mengelola wilayah dan kategori.            |
| `tagihan.batalkan` | Membatalkan tagihan sesuai aturan service. |
| `keluhan.proses`   | Memproses keluhan.                         |
| `pengumuman.tulis` | Membuat/mengelola pengumuman.              |
| `pengguna.kelola`  | Mengelola pengguna sesuai batas delegasi.  |
| `pengaturan.ubah`  | Mengubah pengaturan sistem.                |
| `laporan.baca`     | Membaca laporan.                           |

Total: 14 permission.

## 3. Modul dan fungsi

- **Dashboard:** melihat ringkasan.
- **Pelanggan:** membaca dan mengubah data pelanggan. Tidak memiliki permission hapus.
- **Wilayah dan kategori:** mengelola data master wilayah serta kategori.
- **Tarif:** membaca tarif; tidak dapat mengusulkan atau menyetujui.
- **Tagihan:** membaca dan membatalkan tagihan. Tidak memiliki generate atau terbitkan.
- **Pembayaran:** membaca pembayaran; tidak dapat mencatat, membatalkan, atau menyetujui pembatalan.
- **Tunggakan:** membaca data tunggakan.
- **Keluhan:** memproses keluhan, termasuk perubahan status/penanganan sesuai alur.
- **Pengumuman:** membuat dan mengelola pengumuman.
- **Pengguna:** mengelola pengguna dengan delegasi terbatas. Sekretaris dapat mengundang Seksi Iuran, Seksi Operasional, dan Seksi Penyuluhan; tidak dapat mengundang Ketua, Bendahara, Pelindung, atau Warga.
- **Pengaturan:** mengubah pengaturan sistem.
- **Laporan:** membaca laporan.

## 4. Menu sidebar aktual

- Dashboard
- Pengguna
- Pelanggan
- Wilayah
- Kategori
- Tarif
- Tagihan
- Pembayaran
- Tunggakan
- Keluhan
- Pengumuman
- Laporan

Tagihan, Pembayaran, dan Tunggakan ditampilkan berdasarkan permission baca yang dimiliki Sekretaris. Akses pembatalan tagihan tetap diperiksa secara terpisah oleh server.

## 5. Batasan

Tidak diberikan kewenangan mengusulkan/menyetujui tarif, generate/menerbitkan tagihan, mencatat atau membatalkan pembayaran, menyetujui pembatalan pembayaran, mengajukan/verifikasi setoran, menulis kas, menutup/membuka periode, mengelola pengangkutan/penyuluhan, membaca audit log, atau mengelola akun dengan role di luar delegasi.

## 6. Catatan

Akses halaman dan tindakan dapat berbeda: halaman daftar dapat memakai guard dashboard atau permission baca, sementara tombol dan operasi mutasi memakai permission lebih spesifik. Menu Tagihan, Pembayaran, dan Tunggakan ditampilkan berdasarkan permission baca; tindakan mutasi tetap dibatasi di server.

## 7. Sumber implementasi

- `src/lib/domain/index.ts` — `ROLE_PERMISSIONS[UserRole.SEKRETARIS]`, `canInviteRole`, `canManageUserRole`.
- `src/server/actions/auth.ts` — undangan.
- `src/components/layout/DashboardLayout.tsx` — navigasi.
