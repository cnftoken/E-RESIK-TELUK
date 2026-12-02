# Role: Ketua

## 1. Identitas role

- **Kode role:** `ketua`
- **Nama tampilan:** Ketua
- **Tujuan aktual:** pengawasan dan tata kelola organisasi, termasuk persetujuan tertentu, pengelolaan data administrasi, pengguna, dan konfigurasi.
- **Karakter akses:** kewenangan tata kelola yang luas, tetapi bukan seluruh tindakan keuangan/operasional.

## 2. Permission eksplisit

| Permission                 | Fungsi                                                            |
| -------------------------- | ----------------------------------------------------------------- |
| `dashboard.baca`           | Membaca dashboard.                                                |
| `pelanggan.baca`           | Membaca data pelanggan.                                           |
| `pelanggan.ubah`           | Mengubah dan mengelola data pelanggan sesuai service.             |
| `tarif.baca`               | Membaca tarif.                                                    |
| `pembayaran.baca`          | Membaca pembayaran.                                               |
| `tagihan.baca`             | Membaca tagihan.                                                  |
| `tunggakan.baca`           | Membaca tunggakan.                                                |
| `kas.baca`                 | Membaca buku kas.                                                 |
| `wilayah.kelola`           | Mengelola wilayah dan kategori (kategori memakai permission ini). |
| `tarif.setujui`            | Menyetujui/menolak usulan tarif sesuai alur.                      |
| `periode.buka`             | Membuka kembali periode/buku kas sesuai aturan.                   |
| `pengumuman.tulis`         | Membuat dan mengelola pengumuman.                                 |
| `pengguna.kelola`          | Mengelola pengguna dan undangan sesuai delegasi role.             |
| `pengaturan.ubah`          | Mengubah pengaturan sistem.                                       |
| `laporan.baca`             | Membaca laporan.                                                  |
| `audit.baca`               | Membaca audit log.                                                |
| `pembayaran.setujui_batal` | Memberi persetujuan pembatalan pembayaran.                        |

Total: 17 permission.

## 3. Modul dan fungsi

- **Dashboard:** melihat ringkasan operasional/keuangan.
- **Pelanggan:** melihat dan mengubah data pelanggan. Permission penghapusan tidak diberikan; implementasi saat ini mengarahkan penonaktifan pelanggan, bukan penghapusan permanen.
- **Wilayah dan kategori:** membuat/mengelola struktur wilayah serta kategori pelanggan melalui `wilayah.kelola`.
- **Tarif:** membaca dan menyetujui/menolak usulan tarif. Tidak memiliki `tarif.usul`.
- **Tagihan:** membaca tagihan. Tidak memiliki permission generate, terbitkan, atau batalkan tagihan.
- **Pembayaran:** membaca pembayaran dan menyetujui pembatalan pembayaran. Tidak memiliki permission mencatat atau mengajukan pembatalan pembayaran.
- **Tunggakan:** membaca data tunggakan.
- **Kas:** membaca buku kas dan menggunakan kewenangan `periode.buka` untuk pembukaan kembali sesuai aturan. Tidak memiliki `kas.tulis` atau `periode.tutup`.
- **Keluhan:** tidak memiliki `keluhan.proses`; tidak menjadi role pemroses keluhan berdasarkan matriks.
- **Pengumuman:** membuat/mengelola pengumuman.
- **Pengguna:** mengundang dan mengelola akun. Ketua dapat mengundang seluruh role pengurus; akun Warga tidak dapat diundang.
- **Pengaturan:** mengubah pengaturan sistem.
- **Laporan dan audit:** membaca laporan serta audit log.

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
- Kas
- Pengumuman
- Laporan
- Audit
- Pengaturan

Menu keuangan ditampilkan berdasarkan permission baca yang dimiliki Ketua. Akses tindakan mutasi tetap dibatasi oleh permission masing-masing.

## 5. Pengelolaan pengguna dan undangan

- Ketua dapat mengundang seluruh role pengurus kecuali Warga.
- Warga dibuat melalui pendaftaran mandiri atau administrasi pelanggan, bukan undangan.
- Peran akun ditetapkan saat undangan dibuat; daftar pengguna saat ini tidak menyediakan perubahan role.
- Reset password pelanggan dilakukan setelah verifikasi identitas melalui alur administrasi yang tersedia.

## 6. Batasan

Ketua tidak diberikan permission untuk generate/menerbitkan/membatalkan tagihan, mencatat pembayaran, mengajukan setoran, memverifikasi setoran, menulis transaksi kas, menutup periode, memproses keluhan, mengelola pengangkutan/penyuluhan, atau mengusulkan tarif. Tidak ada permission penghapusan pelanggan permanen.

## 7. Sumber implementasi

- `src/lib/domain/index.ts` — `ROLE_PERMISSIONS[UserRole.KETUA]`, `canInviteRole`.
- `src/server/actions/auth.ts` — validasi undangan.
- `src/server/services/pelanggan.ts` — aturan perubahan/status pelanggan.
- `src/components/layout/DashboardLayout.tsx` — navigasi.
