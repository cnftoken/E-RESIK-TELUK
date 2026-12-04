# Dokumentasi Role E-RESIK Teluk

Dokumen ini adalah indeks dokumentasi peran berdasarkan kondisi kode pada branch `main`. Setiap role memiliki dokumen terpisah yang menjelaskan tujuan, permission eksplisit, modul, fungsi, batasan, dan catatan implementasi.

## Dokumen role

| Role                                    | Dokumen                                        |
| --------------------------------------- | ---------------------------------------------- |
| Pelindung (`pelindung`)                 | [pelindung.md](./pelindung.md)                 |
| Ketua (`ketua`)                         | [ketua.md](./ketua.md)                         |
| Sekretaris (`sekretaris`)               | [sekretaris.md](./sekretaris.md)               |
| Bendahara (`bendahara`)                 | [bendahara.md](./bendahara.md)                 |
| Seksi Iuran (`seksi_iuran`)             | [seksi-iuran.md](./seksi-iuran.md)             |
| Seksi Operasional (`seksi_operasional`) | [seksi-operasional.md](./seksi-operasional.md) |
| Seksi Penyuluhan (`seksi_penyuluhan`)   | [seksi-penyuluhan.md](./seksi-penyuluhan.md)   |
| Warga (`warga`)                         | [warga.md](./warga.md)                         |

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

Navigasi telah diselaraskan dengan permission baca dan workflow yang relevan:

- Tagihan ditampilkan untuk permission baca, generate, terbitkan, atau batalkan.
- Pembayaran ditampilkan untuk permission baca/catat/pengajuan pembatalan/persetujuan pembatalan; validasi pembayaran pelanggan dilakukan Seksi Iuran, sedangkan Bendahara hanya memvalidasi setoran melalui modul Setoran.
- Tunggakan ditampilkan berdasarkan `tunggakan.baca`.
- Setoran ditampilkan untuk permission `setoran.baca`, `setoran.ajukan`, atau `setoran.verifikasi`; pembaca hanya dapat melihat, pengaju hanya melihat setoran sendiri, dan verifikator dapat memeriksa setoran pihak lain. Ekspor/rekap laporan setoran memerlukan `setoran.ajukan` atau `setoran.verifikasi`.
- Kas ditampilkan untuk permission baca atau tulis.
- Modul Keuangan (`/keuangan`) ditampilkan untuk Bendahara melalui `keuangan.baca` dan untuk Ketua melalui `keuangan.detail.baca` dalam mode read-only. Server page membedakan akses baca dan mutasi; server action mutasi tetap hanya menerima Bendahara.
- Keluhan dirutekan berdasarkan kategori terstruktur; Sekretaris menangani umum/administrasi, Seksi Iuran tagihan/pembayaran, Seksi Operasional pengangkutan/kebersihan, dan Ketua seluruh kategori. Query, detail, forwarding, dan server action membatasi kategori serta wilayah.
- Seksi Penyuluhan hanya dapat membuat, melihat, menerbitkan, dan mengarsipkan pengumuman jenis umum/penyuluhan; Ketua dan Sekretaris dapat mengelola semua jenis.
- Halaman Audit hanya dapat diakses Ketua dan Pelindung sesuai spesifikasi `docs/specifications/audit`; aktivitas role lain tetap dicatat tanpa memberi akses baca audit.

Halaman Setoran juga membedakan permission baca, pengajuan, dan verifikasi. Permission `setoran.baca` diberikan kepada Pelindung, Ketua, Sekretaris, Bendahara, dan Seksi Iuran; Sekretaris juga memiliki `kas.baca` tanpa hak mutasi. Menu Wilayah dan Kategori mengikuti `dashboard.baca`, sesuai guard halaman dan list action; seluruh role pengurus dapat melihat data master tersebut, tetapi hanya Ketua dan Sekretaris yang memiliki `wilayah.kelola` untuk melakukan perubahan. Hak mutasi tetap dibatasi oleh pemeriksaan permission masing-masing di server action/service.

Beberapa halaman administratif (misalnya Pelanggan, Wilayah, dan Kategori) memakai guard akses dashboard pada tingkat halaman, lalu membatasi tindakan pengelolaan dengan permission khusus. Karena itu, kemampuan membuka halaman tidak selalu berarti boleh mengubah data.

## Prosedur pemeliharaan

Setiap perubahan role atau permission harus memperbarui:

1. `ROLE_PERMISSIONS` dan/atau definisi `Permission`.
2. Guard halaman dan server action/service yang terkait.
3. Navigasi dan kontrol UI.
4. Dokumen role terdampak dan matriks ini.

Dokumentasi ini dibuat dari inspeksi source code repository, bukan pengujian login langsung untuk setiap role. Validasi perilaku runtime dan pengujian matriks akses masih perlu dilakukan secara terpisah.


## Catatan pembaruan role Ketua dan Bendahara

Ketua kini memiliki permission baca khusus untuk membuka rincian pengeluaran pada `/keuangan` dalam mode read-only. Bendahara tetap menjadi satu-satunya role yang dapat mencatat pengeluaran. Dashboard menampilkan nama role pada judul halaman. Kebijakan approval Rp100.000, pengesahan laporan bulanan, akun kas multi-sumber, rekonsiliasi dengan approval, dan kategori keuangan tersendiri sudah ditetapkan dalam spesifikasi tetapi belum seluruhnya tersedia pada kode.


| Permission | Ketua | Bendahara | Fungsi |
|---|---:|---:|---|
| `persetujuan.baca` | Ya | Tidak | Membaca antrean persetujuan pengeluaran. |
| `pengeluaran.setujui` | Ya | Tidak | Menyetujui atau menolak pengeluaran minimal Rp100.000. |


| Permission | Ketua | Bendahara | Fungsi |
|---|---:|---:|---|
| `laporan.ajukan_pengesahan` | Tidak | Ya | Mengajukan snapshot laporan keuangan bulanan. |
| `laporan.pengesahkan` | Ya | Tidak | Mengesahkan atau menolak laporan bulanan. |


| Permission | Ketua | Bendahara | Fungsi |
|---|---:|---:|---|
| `laporan.ajukan_pengesahan` | Tidak | Ya | Mengajukan snapshot laporan keuangan bulanan. |
| `laporan.pengesahkan` | Ya | Tidak | Mengesahkan atau menolak laporan bulanan. |


| Permission | Ketua | Seksi Iuran | Fungsi |
|---|---:|---:|---|
| `tagihan.ajukan_batal` | Tidak | Ya | Mengajukan pembatalan tagihan pelanggan dalam wilayah tugas. |
| `tagihan.setujui_batal` | Ya | Tidak | Menyetujui atau menolak permohonan pembatalan tagihan. |
