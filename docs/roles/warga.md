# Role: Warga

## 1. Identitas role

- **Kode role:** `warga`
- **Nama tampilan:** Warga
- **Tujuan aktual:** mengakses informasi akun pelanggan milik sendiri dan mengirim/memantau keluhan.
- **Karakter akses:** portal pelanggan; bukan role pengurus.

## 2. Permission eksplisit

| Permission       | Fungsi                                               |
| ---------------- | ---------------------------------------------------- |
| `pelanggan.baca` | Permission dasar untuk akses data pelanggan terkait. |

Total: 1 permission. Akses portal dan keluhan juga memiliki pemeriksaan role/kepemilikan khusus; kemampuan warga tidak hanya ditentukan oleh matriks permission umum.

## 3. Modul dan fungsi

Portal Warga menampilkan status layanan, tanggal mulai layanan, dan tanggal mulai penagihan milik akun pelanggan yang tertaut. Warga hanya dapat melihat informasi tersebut dan tidak dapat mengubah status maupun tanggal aktivasi.

- **Portal Warga (`/portal`):**
  - Melihat profil pelanggan yang tertaut ke akun.
  - Melihat tagihan dan status pembayaran milik pelanggan tersebut.
  - Melihat riwayat pembayaran dan kuitansi.
  - Melihat informasi pengangkutan yang dipublikasikan dan sesuai cakupan.
  - Melihat kegiatan penyuluhan yang tersedia untuk warga.
  - Melihat pengumuman aktif yang sesuai target wilayah/kategori.
  - Melihat keluhan yang dibuat akun/pelanggan tersebut dan status penanganannya.
- **Keluhan (`/keluhan`):**
  - Membuat keluhan dengan judul, deskripsi, dan kategori tagihan/pembayaran, pengangkutan/kebersihan, atau umum/administrasi.
  - Melihat keluhan milik sendiri dan perkembangan penanganannya.
  - Tidak memperoleh kewenangan pemrosesan keluhan pengurus.

Portal mengambil data berdasarkan user ID yang sedang login. Jika akun tidak memiliki relasi pelanggan, halaman menampilkan kondisi data pelanggan belum tersedia dan meminta warga menghubungi administrator.

## 4. Menu sidebar aktual

- Portal Warga
- Keluhan

Portal Warga ditampilkan khusus untuk role Warga. Menu Keluhan ditampilkan untuk Warga melalui pengecualian `allowWarga`, walaupun Warga tidak memiliki permission `keluhan.proses`.

## 5. Pembuatan akun dan identitas pelanggan

- Warga baru mendaftar melalui `/register`; pendaftaran mandiri membuat akun dan data pelanggan dalam satu alur aplikasi.
- Akun Warga baru langsung aktif setelah berhasil dibuat.
- Nomor pelanggan dibuat dari nomor telepon awal dan tidak berubah ketika nomor kontak diperbarui.
- NIK, nomor telepon, dan email yang sudah tercatat menyebabkan pendaftaran ditolak.
- Undangan akun tidak menerima role Warga.
- Administrasi pelanggan juga membuat akun Warga tertaut; reset password dilakukan pengurus setelah verifikasi identitas.
- Tidak tersedia alur penautan akun Warga secara manual melalui undangan.
- Jika data pelanggan historis tidak tertaut ke akun, portal tidak dapat menampilkan profil pelanggan tersebut sampai data diperiksa administrator melalui proses terkontrol.

## 6. Batasan

Pada modul Manajemen Pelanggan, akun Warga hanya dapat melihat satu data pelanggan yang tertaut melalui `pelanggan.userId`. Mengubah ID pada URL atau parameter tidak boleh membuka data pelanggan lain. Warga tanpa relasi pelanggan tidak memperoleh daftar pelanggan apa pun.

Warga tidak memiliki permission untuk:

- Mengelola atau mengubah data pelanggan.
- Membaca data pelanggan lain.
- Membuat/mengubah tarif atau tagihan.
- Mencatat, membatalkan, atau menyetujui pembayaran.
- Melihat/mengelola setoran atau buku kas.
- Mengelola wilayah/kategori.
- Memproses keluhan warga lain.
- Mengelola pengangkutan, penyuluhan, atau pengumuman.
- Mengakses laporan, audit, pengguna, atau pengaturan.

Akses informasi keuangan di portal dibatasi pada data pelanggan yang tertaut, bukan akses umum ke modul administrasi keuangan.

## 7. Lupa kata sandi

Pemulihan kata sandi otomatis melalui email belum tersedia. Warga perlu menghubungi administrator/pengurus untuk proses verifikasi identitas dan reset password.

## 8. Sumber implementasi

- `src/lib/domain/index.ts` — `ROLE_PERMISSIONS[UserRole.WARGA]`.
- `src/app/(dashboard)/portal/page.tsx`.
- `src/server/services/portal-warga.ts`.
- `src/server/actions/keluhan.ts`.
- `src/server/services/registration.ts`.
- `src/server/actions/auth.ts` — penolakan undangan Warga.
