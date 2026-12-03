# Role: Pelindung

## 1. Identitas role

- **Kode role:** `pelindung`
- **Nama tampilan:** Pelindung
- **Tujuan aktual:** pemantauan dan pengawasan informasi operasional serta keuangan.
- **Karakter akses:** dominan baca; tidak diberikan permission perubahan data pada matriks role.

## 2. Permission eksplisit

Didefinisikan dalam `ROLE_PERMISSIONS[PELINDUNG]`:

| Permission        | Arti                     |
| ----------------- | ------------------------ |
| `dashboard.baca`  | Membaca dashboard.       |
| `pelanggan.baca`  | Membaca data pelanggan.  |
| `tarif.baca`      | Membaca data tarif.      |
| `pembayaran.baca` | Membaca data pembayaran. |
| `tagihan.baca`    | Membaca data tagihan.    |
| `tunggakan.baca`  | Membaca data tunggakan.  |
| `setoran.baca`    | Membaca data setoran.    |
| `kas.baca`        | Membaca buku kas.        |
| `laporan.baca`    | Membaca laporan.         |
| `audit.baca`      | Membaca audit log.       |

Total: 10 permission. Role ini tidak diberi permission tulis, persetujuan, pengelolaan pengguna, atau pengaturan.

## 3. Modul dan fungsi

| Modul      | Fungsi berdasarkan permission                                                                                    |
| ---------- | ---------------------------------------------------------------------------------------------------------------- |
| Dashboard  | Melihat ringkasan pelanggan, tagihan, pembayaran, tunggakan, aktivitas, dan statistik yang disediakan dashboard. |
| Pelanggan  | Membaca data pelanggan. Tidak memiliki `pelanggan.ubah`.                                                         |
| Tarif      | Membaca tarif dan statusnya. Tidak dapat mengusulkan atau menyetujui tarif.                                      |
| Tagihan    | Memiliki permission baca tagihan. Tidak dapat generate, menerbitkan, atau membatalkan melalui permission role.   |
| Pembayaran | Memiliki permission baca pembayaran. Tidak dapat mencatat atau membatalkan pembayaran melalui permission role.   |
| Tunggakan  | Memiliki permission baca tunggakan. Tidak memiliki permission untuk tindakan generate/penagihan khusus.          |
| Setoran    | Membaca daftar dan detail setoran; tidak dapat mengajukan atau memverifikasi setoran.                                |
| Kas        | Memiliki permission baca buku kas. Tidak memiliki `kas.tulis` atau `periode.tutup`.                              |
| Laporan    | Membaca laporan.                                                                                                 |
| Audit      | Membaca audit log.                                                                                               |

## 4. Menu sidebar aktual

Berdasarkan filter navigasi di `DashboardLayout.tsx`, menu yang ditampilkan untuk role ini adalah:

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

Menu Setoran dan Kas ditampilkan berdasarkan permission baca yang dimiliki Pelindung. Setoran hanya dapat dibaca pada halaman daftar/detail; ekspor, cetak bukti, ringkasan dashboard, dan laporan setoran memerlukan permission pengaju atau verifikator. Akses mutasi tetap ditolak oleh pemeriksaan permission server.

## 5. Batasan

- Tidak memiliki kewenangan mengubah data pelanggan.
- Hanya dapat melihat data wilayah/kategori; tidak dapat mengelolanya.
- Tidak dapat mengusulkan/menyetujui tarif.
- Tidak dapat membuat, menerbitkan, atau membatalkan tagihan.
- Tidak dapat mencatat atau membatalkan pembayaran maupun menyetujui pembatalannya.
- Tidak dapat mengajukan atau memverifikasi setoran.
- Tidak dapat menulis transaksi kas atau menutup/membuka periode.
- Tidak dapat memproses keluhan, mengelola pengangkutan/penyuluhan/pengumuman.
- Tidak dapat mengelola pengguna atau pengaturan sistem.

## 6. Ketentuan operasional dan catatan

Permission baca tidak otomatis menjamin semua tautan tersedia di sidebar. Beberapa halaman juga memiliki guard tersendiri. Akses langsung ke route harus mengikuti guard halaman dan pemeriksaan server action, bukan hanya daftar menu.

## 7. Sumber implementasi

- `src/lib/domain/index.ts` — `UserRole.PELINDUNG`, `Permission`, `ROLE_PERMISSIONS`.
- `src/components/layout/DashboardLayout.tsx` — filter navigasi.
- `src/server/auth/page-access.ts` — helper akses halaman.
