# Role: Seksi Operasional

## 1. Identitas role

- **Kode role:** `seksi_operasional`
- **Nama tampilan:** Seksi Operasional
- **Tujuan aktual:** pengelolaan jadwal dan realisasi pengangkutan sampah, kendala lapangan, serta pemrosesan keluhan.
- **Karakter akses:** operasional lapangan yang wajib dibatasi pada `wilayahId` akun.

## 2. Permission eksplisit

| Permission          | Fungsi                                    |
| ------------------- | ----------------------------------------- |
| `dashboard.baca`    | Membaca dashboard.                        |
| `pelanggan.baca`    | Membaca data pelanggan.                   |
| `operasional.tulis` | Mengelola modul operasional/pengangkutan. |
| `keluhan.proses`    | Memproses keluhan.                        |
| `laporan.baca`      | Membaca laporan.                          |

Total: 5 permission.

## 3. Modul dan fungsi

- **Dashboard:** melihat ringkasan. Dashboard mengenali role ini sebagai petugas lapangan.
- **Pelanggan:** membaca data pelanggan yang diperlukan untuk operasional.
- **Pengangkutan:** membuat/mengelola rute, kendaraan, petugas, jadwal, publikasi jadwal, realisasi pelaksanaan, dokumentasi, serta kendala operasional sesuai fungsi modul.
- **Keluhan:** memproses keluhan sesuai permission.
- **Laporan:** membaca laporan.

## 4. Menu sidebar aktual

- Dashboard
- Pelanggan
- Wilayah (lihat saja)
- Kategori (lihat saja)
- Keluhan
- Pengangkutan
- Laporan

## 5. Cakupan wilayah

Akun Seksi Operasional wajib memiliki `wilayahId`; halaman dan server action menolak akses operasional bila wilayah belum ditetapkan. Daftar rute, petugas lapangan, jadwal, dan kendala hanya menampilkan wilayah tugas. Pembuatan dan perubahan jadwal/kendala, publikasi, realisasi, dokumentasi foto, serta perubahan aset rute/petugas memvalidasi wilayah pada sisi server. Foto pengangkutan juga diperiksa terhadap wilayah pada endpoint unduhan.

## 6. Batasan

Tidak memiliki permission mengubah pelanggan atau mengelola wilayah/kategori (akses hanya baca), mengakses fungsi keuangan untuk generate/tagihan, mencatat/membatalkan pembayaran, mengajukan/memverifikasi setoran, menulis kas, menutup/membuka periode, mengelola penyuluhan/pengumuman, pengguna/pengaturan, atau membaca audit log.

## 7. Catatan dokumentasi

Permission `operasional.tulis` melindungi halaman pengangkutan. Fitur kendala operasional dan dokumentasi merupakan bagian workflow modul, bukan permission terpisah di matriks role.

## 8. Sumber implementasi

- `src/lib/domain/index.ts` — `ROLE_PERMISSIONS[UserRole.SEKSI_OPERASIONAL]`.
- `src/server/auth/page-access.ts` — helper cakupan wilayah petugas.
- `src/app/(dashboard)/pengangkutan/page.tsx`.
- `src/server/services/operasional.ts` dan `operasional-dokumentasi.ts`.
