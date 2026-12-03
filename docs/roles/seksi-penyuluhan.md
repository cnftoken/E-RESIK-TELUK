# Role: Seksi Penyuluhan

## 1. Identitas role

- **Kode role:** `seksi_penyuluhan`
- **Nama tampilan:** Seksi Penyuluhan
- **Tujuan aktual:** mengelola kegiatan edukasi/penyuluhan warga, peserta, dokumentasi, dan pengumuman.
- **Karakter akses:** operasional kegiatan sosial/edukasi.

## 2. Permission eksplisit

| Permission         | Fungsi                         |
| ------------------ | ------------------------------ |
| `dashboard.baca`   | Membaca dashboard.             |
| `pelanggan.baca`   | Membaca data pelanggan.        |
| `penyuluhan.tulis` | Mengelola kegiatan penyuluhan. |
| `pengumuman.tulis` | Membuat/mengelola pengumuman.  |
| `laporan.baca`     | Membaca laporan.               |

Total: 5 permission.

## 3. Modul dan fungsi

- **Dashboard:** melihat ringkasan yang tersedia.
- **Pelanggan:** membaca data pelanggan sebagai referensi peserta/target kegiatan.
- **Penyuluhan:** membuat dan mengelola kegiatan, jenis kegiatan, jadwal, lokasi, deskripsi, penanggung jawab, status, visibilitas, peserta, kehadiran, dan dokumentasi.
- **Pengumuman:** membuat, menerbitkan, dan mengarsipkan hanya jenis `penyuluhan` dan `umum`; jenis tagihan dan pengangkutan berada di luar kewenangan.
- **Laporan:** membaca laporan.

## 4. Menu sidebar aktual

- Dashboard
- Pelanggan
- Wilayah (lihat saja)
- Kategori (lihat saja)
- Penyuluhan
- Pengumuman
- Laporan

## 5. Batasan

Tidak memiliki permission mengubah pelanggan atau mengelola wilayah/kategori (akses hanya baca), mengakses operasi tagihan/pembayaran/tunggakan/setoran/kas, memproses keluhan, mengelola pengangkutan, mengelola pengguna/pengaturan, atau membaca audit log.

## 6. Catatan

Publikasi kegiatan dan pengumuman menentukan apakah informasi dapat muncul pada portal warga. Hak mengelola kegiatan tidak berarti semua kegiatan otomatis terlihat publik; visibilitas dan status publikasi tetap mengikuti aturan modul.

## 7. Sumber implementasi

- `src/lib/domain/index.ts` — `ROLE_PERMISSIONS[UserRole.SEKSI_PENYULUHAN]`.
- `src/app/(dashboard)/penyuluhan/page.tsx`.
- `src/server/services/operasional.ts` (workflow penyuluhan).
- `src/server/services/pengumuman.ts`.
