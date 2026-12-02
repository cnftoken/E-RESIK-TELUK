# Role: Bendahara

## 1. Identitas role

- **Kode role:** `bendahara`
- **Nama tampilan:** Bendahara
- **Tujuan aktual:** pengelolaan transaksi keuangan, verifikasi setoran, pembukuan kas, penutupan periode, dan pelaporan.
- **Karakter akses:** role utama pencatatan dan rekonsiliasi keuangan.

## 2. Permission eksplisit

| Permission                 | Fungsi                                                  |
| -------------------------- | ------------------------------------------------------- |
| `dashboard.baca`           | Membaca dashboard.                                      |
| `pelanggan.baca`           | Membaca pelanggan.                                      |
| `tarif.baca`               | Membaca tarif.                                          |
| `pembayaran.baca`          | Membaca pembayaran.                                     |
| `tagihan.baca`             | Membaca tagihan.                                        |
| `tunggakan.baca`           | Membaca tunggakan.                                      |
| `tarif.usul`               | Mengusulkan tarif.                                      |
| `tagihan.terbitkan`        | Menerbitkan tagihan.                                    |
| `pembayaran.catat`         | Mencatat pembayaran.                                    |
| `pembayaran.batalkan`      | Mengajukan/melakukan pembatalan pembayaran sesuai alur. |
| `pembayaran.setujui_batal` | Menyetujui pembatalan pembayaran.                       |
| `setoran.verifikasi`       | Memverifikasi setoran.                                  |
| `kas.tulis`                | Menulis transaksi/pengelolaan buku kas.                 |
| `kas.baca`                 | Membaca buku kas.                                       |
| `periode.tutup`            | Menutup periode/buku kas.                               |
| `pengaturan.ubah`          | Mengubah pengaturan sistem.                             |
| `laporan.baca`             | Membaca laporan.                                        |
| `audit.baca`               | Membaca audit log.                                      |

Total: 18 permission.

## 3. Modul dan fungsi

- **Dashboard:** memantau ringkasan operasional/keuangan.
- **Tarif:** membaca dan mengusulkan tarif. Tidak memiliki `tarif.setujui`.
- **Tagihan:** membaca dan menerbitkan tagihan. Tidak memiliki `tagihan.generate` atau `tagihan.batalkan`; proses generate berada pada role yang memiliki permission tersebut.
- **Pembayaran:** membaca, mencatat, dan membatalkan pembayaran serta memiliki permission persetujuan pembatalan. Alur pembatalan tetap mengikuti pemeriksaan server dan aturan status.
- **Tunggakan:** membaca data tunggakan.
- **Setoran:** memverifikasi setoran yang diajukan petugas. Tidak memiliki `setoran.ajukan`.
- **Kas:** membaca dan menulis transaksi/pengelolaan buku kas serta menutup periode.
- **Pengaturan:** mengubah pengaturan sistem.
- **Laporan dan audit:** membaca laporan dan audit log.
- **Pelanggan:** membaca data pelanggan; tidak memiliki permission perubahan pelanggan.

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
- Kas
- Laporan
- Audit
- Pengaturan

Menu Tagihan, Tunggakan, dan Setoran kini tampil berdasarkan permission baca/verifikasi yang dimiliki Bendahara. Tindakan mengajukan setoran tetap tidak tersedia bagi Bendahara; ia hanya dapat memverifikasi.

## 5. Batasan

Tidak memiliki permission mengubah pelanggan atau mengelola wilayah/kategori (akses hanya baca), menyetujui tarif, generate atau membatalkan tagihan, mengajukan setoran, mengelola keluhan, pengangkutan, penyuluhan, pengumuman, pengguna, atau membaca audit selain permission yang memang tercantum. Tidak memiliki `periode.buka`.

## 6. Kontrol dan jejak transaksi

Pembayaran dan pembatalannya dicatat melalui workflow transaksi; pembatalan bukan penghapusan histori. Setoran diverifikasi terhadap pembayaran yang diajukan petugas. Penutupan buku kas memiliki pemeriksaan agar setoran yang masih menunggu verifikasi tidak diabaikan. Detail alur tetap mengikuti validasi service.

## 7. Sumber implementasi

- `src/lib/domain/index.ts` — `ROLE_PERMISSIONS[UserRole.BENDAHARA]`.
- `src/server/actions/setoran.ts`, `pembayaran.ts`, `kas` — operasi terkait.
- `src/components/layout/DashboardLayout.tsx` — navigasi.
