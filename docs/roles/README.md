# Dokumentasi Role E-RESIK Teluk

Dokumen ini adalah indeks dokumentasi peran berdasarkan kondisi kode pada branch `main`. Setiap role memiliki dokumen terpisah yang menjelaskan tujuan, permission eksplisit, modul, fungsi, batasan, dan catatan implementasi.

## Dokumen role

| Role | Dokumen |
|---|---|
| Pelindung (`pelindung`) | [pelindung.md](./pelindung.md) |
| Ketua (`ketua`) | [ketua.md](./ketua.md) |
| Sekretaris (`sekretaris`) | [sekretaris.md](./sekretaris.md) |
| Bendahara (`bendahara`) | [bendahara.md](./bendahara.md) |
| Seksi Iuran (`seksi_iuran`) | [seksi-iuran.md](./seksi-iuran.md) |
| Seksi Operasional (`seksi_operasional`) | [seksi-operasional.md](./seksi-operasional.md) |
| Seksi Penyuluhan (`seksi_penyuluhan`) | [seksi-penyuluhan.md](./seksi-penyuluhan.md) |
| Warga (`warga`) | [warga.md](./warga.md) |

## Sumber kebenaran teknis

Pemetaan permission saat ini didefinisikan di `src/lib/domain/index.ts` pada `ROLE_PERMISSIONS`. Daftar permission juga didefinisikan di file yang sama. Navigasi sidebar berada di `src/components/layout/DashboardLayout.tsx`; pemeriksaan akses halaman ada di halaman masing-masing dan helper `src/server/auth/page-access.ts`; pemeriksaan operasi server tersebar pada server actions dan services.

Dokumentasi ini merekam implementasi yang ditemukan, bukan rancangan kewenangan ideal. Jika dokumen ini berbeda dengan kode, kode saat ini adalah perilaku aktual aplikasi sampai ada perubahan implementasi.

## Cara membaca hak akses

- **Permission** adalah hak yang secara eksplisit diberikan pada role di `ROLE_PERMISSIONS`.
- **Akses menu** berarti item navigasi ditampilkan di sidebar. Ini tidak selalu sama dengan akses halaman atau permission baca.
- **Akses halaman** ditentukan oleh guard pada page/layout terkait.
- **Tindakan** harus tetap divalidasi oleh server action/service. Tersembunyinya tombol bukan pengganti otorisasi backend.
- **Tidak tercantum** berarti permission tersebut tidak diberikan secara eksplisit kepada role dalam matriks saat ini; jangan menganggap role dapat melakukan tindakan itu.

## Catatan konsistensi yang ditemukan

Sidebar saat ini menggunakan permission yang berorientasi tindakan untuk beberapa menu, bukan permission baca:
- Tagihan dan Tunggakan memakai `tagihan.generate`.
- Pembayaran memakai `pembayaran.catat`.
- Setoran memakai `setoran.ajukan`.
- Kas memakai `kas.tulis`.

Akibatnya, role yang hanya memiliki permission baca atau verifikasi dapat tidak melihat menu tersebut meskipun mempunyai permission lain yang relevan. Contohnya Bendahara memiliki `setoran.verifikasi` tetapi menu Setoran difilter memakai `setoran.ajukan`; Pelindung memiliki `kas.baca` tetapi menu Kas memakai `kas.tulis`. Ketua/Sekretaris memiliki `tagihan.baca` tetapi menu Tagihan memakai `tagihan.generate`. Ini dicatat sebagai kondisi aktual, bukan ditafsirkan sebagai larangan akses yang lebih luas dari permission.

Beberapa halaman administratif (misalnya Pelanggan, Wilayah, dan Kategori) memakai guard akses dashboard pada tingkat halaman, lalu membatasi tindakan pengelolaan dengan permission khusus. Karena itu, kemampuan membuka halaman tidak selalu berarti boleh mengubah data.

## Prosedur pemeliharaan

Setiap perubahan role atau permission harus memperbarui:
1. `ROLE_PERMISSIONS` dan/atau definisi `Permission`.
2. Guard halaman dan server action/service yang terkait.
3. Navigasi dan kontrol UI.
4. Dokumen role terdampak dan matriks ini.

Dokumentasi ini dibuat dari inspeksi source code repository, bukan pengujian login langsung untuk setiap role. Validasi perilaku runtime dan pengujian matriks akses masih perlu dilakukan secara terpisah.
