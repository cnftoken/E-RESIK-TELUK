# Audit Dead Code dan Implementasi E-RESIK Teluk

Tanggal audit: 3 Desember 2026  
Cakupan: branch `main`, kode aplikasi, service, server action, skema Drizzle, migrasi, README, dan dokumentasi fitur.

## 1. Batas audit

Repository tidak memiliki `AGENTS.md`, `PRD.md`, maupun `docs/PRD.md`. Karena itu, audit ini membandingkan perilaku kode aktif dengan skema database, migrasi, matriks permission, pengujian yang tersedia, README, dan dokumentasi fitur. Kesesuaian terhadap persyaratan PRD eksternal belum dapat dipastikan.

Audit dilakukan melalui pembacaan source repository. Perintah lokal seperti lint, typecheck, unit test, integration test, E2E, dan build belum dijalankan dari lingkungan ini. Status CI dan deployment dicatat terpisah di bagian verifikasi.

## 2. Temuan dan perbaikan

| Prioritas | Temuan                                                                                                                                                                                                          | Perbaikan                                                                                                                                                                                                                                |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kritis    | Sekretaris dapat mengundang role istimewa dan menonaktifkan akun Ketua/Bendahara/Pelindung. Pemeriksaan permission umum tidak membatasi role target.                                                            | Ditambahkan kebijakan `canInviteRole` dan `canManageUserRole`. Pemeriksaan dilakukan pada server action/service, opsi form disaring, dan otorisasi inviter diperiksa ulang ketika undangan diterima.                                     |
| Tinggi    | Alur undangan lama memungkinkan akun warga dibuat terpisah dari pendaftaran pelanggan dan kemudian ditautkan.                                                                                                   | Pendaftaran pelanggan mandiri kini membuat akun dan data pelanggan aktif sekaligus. Undangan dibatasi untuk akun pengurus; penerimaan undangan warga lama dan penautan pelanggan ditolak.                                           |
| Sedang    | Form tambah pelanggan administrasi masih meminta nomor pelanggan manual.                                                                                                                                        | Pembuatan data pelanggan administrasi mewajibkan nomor telepon dan email, membuat akun Warga tertaut dalam alur kompensasi, serta menghasilkan nomor pelanggan dari telepon `08`; admin menetapkan password setelah verifikasi identitas. Pada edit, nomor pelanggan tetap read-only.                                             |
| Tinggi    | Buku kas menggunakan status setoran lama `diterima`, padahal enum aktif memakai `diajukan`, `diverifikasi`, dan `selisih`.                                                                                      | Query buku kas memakai status enum aktif. Perhitungan pemasukan menggunakan nilai fisik `totalDisetor`, bukan total nominal pembayaran yang dicatat petugas.                                                                             |
| Tinggi    | Buku kas yang dibuka kembali tidak dapat ditutup atau menerima transaksi lagi karena operasi hanya menerima status `draft`.                                                                                     | Status `dibuka_kembali` sekarang dapat menerima transaksi dan ditutup ulang.                                                                                                                                                             |
| Tinggi    | Penutupan buku kas dapat berlomba dengan penambahan transaksi atau verifikasi setoran karena pemeriksaan status dilakukan di luar transaksi.                                                                    | Penutupan, pembukaan kembali, dan penambahan transaksi mengunci baris buku kas. Penutupan juga ditolak jika masih ada setoran yang menunggu verifikasi. Pengajuan/verifikasi setoran memeriksa status buku kas pada transaksi yang sama. |
| Tinggi    | Aksi tolak setoran hanya menulis catatan/verifikator, tetapi tetap menyimpan nominal fisik sehingga petugas tidak dapat mengirim ulang koreksi.                                                                 | Aksi diubah menjadi permintaan perbaikan. Nominal fisik dan data verifikator direset, catatan alasan disimpan, dan petugas dapat mengirim ulang setoran.                                                                                 |
| Tinggi    | Pemeriksaan invariant memakai kolom/tabel lama yang tidak ada pada skema aktif: I-5 membaca kolom lama pada `nomor_urut`, I-6 memakai nilai enum tunai huruf besar, dan I-7 membaca tabel `kas` yang tidak ada. | Query I-5 diselaraskan dengan sequence kuitansi `KW`; I-6 memakai nilai enum `tunai`; I-7 membandingkan pembayaran tunai aktif dengan detail setoran terverifikasi berdasarkan tanggal WIB dan skema yang tersedia.                      |
| Tinggi    | Query invariant I-1 menggabungkan alokasi pembayaran dan ledger sekaligus sehingga beberapa baris pada kedua sisi dapat menggandakan hasil agregasi.                                                            | Agregasi alokasi dan ledger dipisah ke CTE sebelum dibandingkan per pembayaran.                                                                                                                                                          |
| Sedang    | Job cron membungkus pencatatan job dan proses kerja dalam transaksi yang sama. Kegagalan proses dapat me-rollback catatan job gagal.                                                                            | Job dimulai sebagai baris persisten, proses dijalankan setelahnya, lalu status sukses/gagal diperbarui secara terpisah. Proses penandaan tunggakan tetap memakai transaksi database tersendiri.                                          |
| Sedang    | Cron generate tagihan memakai UUID nol sebagai identitas aktor audit.                                                                                                                                           | Proses sistem memakai `actorId: null`, bukan identitas pengguna palsu.                                                                                                                                                                   |
| Sedang    | Rate limit login menggunakan pola baca-lalu-tulis, sehingga beberapa kegagalan login paralel dapat kehilangan increment.                                                                                        | Pencatatan kegagalan login memakai atomic upsert dan ekspresi SQL untuk menghitung percobaan serta lockout.                                                                                                                              |
| Sedang    | UI lupa kata sandi mengklaim instruksi telah dikirim meski konfigurasi Better Auth tidak memiliki callback/provider pengiriman email.                                                                           | Form yang tidak dapat mengirim email dihapus. Halaman menjelaskan keterbatasan dan mengarahkan pengguna menghubungi administrator.                                                                                                       |
| Rendah    | Sejumlah helper dan konstanta tidak mempunyai pemakaian: `userHasAnyPermission`, `currentTanggalWib`, serta konstanta konfigurasi lama yang tidak diimpor.                                                      | Helper dan konstanta yang tidak dipakai dihapus; `src/lib/config.ts` kini hanya memuat konfigurasi rate limit aktif.                                                                                                                     |
| Rendah    | `getBukuKasList` dan `getBukuKasDetail` pada server action kas tidak mempunyai pemanggil dan berisi query status setoran lama.                                                                                  | Kedua fungsi yang tidak terpakai dihapus.                                                                                                                                                                                                |
| Rendah    | Form lupa kata sandi merupakan dead code karena tidak ada pengiriman email.                                                                                                                                     | Komponen `ForgotPasswordForm` dihapus bersama action request reset yang tidak dapat menyelesaikan pengiriman.                                                                                                                            |

## 3. Perubahan workflow yang sekarang tersedia

### Pendaftaran pelanggan dan akun

1. Warga baru mengisi seluruh data pelanggan, nomor telepon berawalan `08`, email, dan password melalui `/register`.
2. Sistem menolak NIK, nomor telepon, atau email yang sudah tercatat; pelanggan yang sudah memiliki data diarahkan login atau menghubungi admin.
3. Nomor pelanggan dibuat dari nomor telepon pertama. Perubahan nomor telepon kontak tidak mengubah nomor pelanggan.
4. Data pelanggan dan akun warga dibuat aktif bersamaan; NIK disimpan terenkripsi dan pemeriksaan duplikasi memakai hash HMAC.
5. Undangan hanya untuk akun pengurus. Pembuatan akun warga melalui undangan lama dan penautan manual telah ditolak.
6. Ketua/Sekretaris dapat mereset password pelanggan setelah verifikasi identitas; password ditetapkan melalui Better Auth dan sesi lama dicabut.
7. Manajemen pengguna dapat mencari akun berdasarkan nomor pelanggan untuk membantu proses pemulihan. Pembuatan data pelanggan oleh admin juga membuat akun Warga tertaut; password acak awal tidak dibagikan dan harus ditetapkan admin setelah verifikasi identitas.

### Setoran dan buku kas

1. Setoran diajukan untuk periode berjalan.
2. Bendahara memverifikasi setoran atau meminta perbaikan.
3. Permintaan perbaikan mengosongkan nominal fisik sehingga petugas dapat mengirim ulang.
4. Buku kas hanya dapat ditutup setelah tidak ada setoran berstatus diajukan.
5. Perhitungan pemasukan memakai nominal fisik yang diverifikasi, termasuk setoran berstatus selisih.
6. Buku kas yang dibuka kembali dapat menerima transaksi dan ditutup ulang.
7. Transaksi manual dicatat melalui `/kas/[id]/transaksi/tambah`; server menolak nominal nol, negatif, desimal, lebih dari 15 digit, jenis transaksi di luar pemasukan/pengeluaran, dan referensi yang tidak berpasangan.

## 3.1 Pemeriksaan ulang pendaftaran warga (3 Desember 2026)

Pemeriksaan ulang source pada branch `main` menemukan bahwa implementasi pendaftaran mandiri tidak memakai status review: `/register` memvalidasi input melalui server action, memeriksa kategori/wilayah aktif, membatasi percobaan per nomor telepon, memeriksa duplikasi telepon/NIK/email, lalu membuat akun Better Auth dan data pelanggan aktif. NIK dienkripsi; hash HMAC NIK/telepon dipakai untuk indeks unik dan deteksi duplikasi. Nomor pelanggan ditetapkan dari nomor telepon awal. Endpoint Better Auth `sign-up` publik ditolak; akun warga hanya dibuat lewat alur pendaftaran atau administrasi pelanggan.

**Catatan konsistensi dan risiko:**
- Pembuatan akun Better Auth dan insert pelanggan bukan satu transaksi atomik. Jika insert pelanggan gagal, service mencoba menghapus akun baru sebagai kompensasi. Ini mengurangi risiko akun yatim, tetapi kegagalan kompensasi masih mungkin dan perlu dipantau.
- Rate limit pendaftaran saat ini memakai HMAC nomor telepon sebagai kunci (3 percobaan/15 menit), bukan alamat IP/perangkat. Rotasi nomor dapat melewati batas ini; pertimbangkan lapisan rate limit tambahan di edge/proxy yang mempercayai header IP dari platform.
- Constraint unik database untuk hash NIK dan telepon melindungi duplikasi konkuren. Email dinormalisasi menjadi huruf kecil pada server action dan dicek tanpa membedakan kapitalisasi sebelum pembuatan akun.
- Tes action yang tersedia memvalidasi input, penolakan nomor bukan awalan 08, dan penolakan pengguna yang sudah login. Belum ditemukan integration test service yang membuktikan rollback/kompensasi, duplikasi data lama, atau pendaftaran konkuren.
- Dokumentasi fitur sebelumnya masih menyebut status review dan undangan pelanggan; teks tersebut telah dikoreksi pada dokumen workflow. Status pendaftaran yang menunggu/disetujui/ditolak bukan workflow aktif.

## 4. Implementasi yang masih belum lengkap

Hal berikut belum diklaim sebagai fitur aktif:

- **Pemulihan kata sandi mandiri melalui email:** provider/callback pengiriman email belum tersedia. Reset password pelanggan tersedia melalui Ketua/Sekretaris setelah verifikasi identitas; seluruh sesi lama dicabut.
- **Notifikasi email/WhatsApp:** konfigurasi operasional masih `NOTIF_DRIVER=dry-run`; adapter provider dan pengiriman nyata belum tersedia.
- **Payment gateway:** pembayaran masih dicatat oleh petugas; integrasi gateway tidak tersedia.
- **Pencatatan kas manual:** form dan validasi nominal sudah tersedia. Transaksi referensi eksternal belum mempunyai selector khusus di UI dan hanya dapat diisi melalui request yang memenuhi validasi pasangan ID/tipe.
- **Scheduler ekspor otomatis:** scheduler dinonaktifkan sesuai dokumentasi repository. Job ekspor dipicu oleh permintaan ekspor atau worker manual.
- **Spesifikasi formal:** PRD dan AGENTS tidak tersedia dalam repository, sehingga audit kesesuaian terhadap dokumen tersebut memerlukan sumber dokumen yang benar.
- **Data awal:** tidak ada seed domain. Database perlu disiapkan melalui prosedur organisasi dan migrasi yang telah direview.

## 5. Verifikasi dan risiko tersisa

- Pengujian unit baru untuk kebijakan penetapan role ditambahkan pada `src/lib/__tests__/rbac-matrix.test.ts`.
- Tidak ada klaim bahwa lint, typecheck, test suite, integration test, E2E, atau build lokal telah berhasil; semua itu belum dijalankan dari lingkungan audit.
- CI workflow dikonfigurasi untuk setiap push ke `main`. Run terakhir yang tersedia (`46886885791`, SHA `3487436`) gagal pada pemeriksaan placeholder `08xxxxxxxxxx`; contoh nomor telah diperbaiki. Belum ada run yang terasosiasi dengan HEAD saat audit ini diperbarui, sehingga lint/typecheck/test/build pada perubahan setelahnya belum terverifikasi.
- Deployment Vercel dapat gagal karena kuota deployment harian akun/proyek. Kegagalan kuota bukan bukti bahwa build source berhasil atau gagal; deployment production harus diverifikasi setelah kuota tersedia.
- Query invariant telah diselaraskan dengan skema aktif melalui inspeksi source dan migrasi, tetapi perlu dikonfirmasi lagi oleh integration test pada PostgreSQL 18 dengan dataset uji yang mencakup pembayaran multi-alokasi, kredit, setoran selisih, dan pembukaan kembali buku kas.

## 6. Area yang perlu dipantau pada audit berikutnya

- Uji konkurensi pendaftaran pelanggan dengan NIK/nomor telepon yang sama dan uji reset password sesuai matriks role.
- Uji cashbook close/reopen dengan setoran diverifikasi, setoran selisih, setoran pending, dan transaksi manual.
- Uji seluruh query I-1 sampai I-7 pada database disposable yang berisi skenario valid dan invalid.
- Audit ulang semua server action terhadap permission dan pembatasan cakupan wilayah.
- Uji pembuatan pelanggan melalui administrasi untuk memastikan nomor pelanggan selalu berasal dari nomor telepon dan tetap stabil saat nomor kontak diubah.
- Audit pemakaian komponen UI dan helper lain dengan hasil lint/typecheck serta analisis import statis penuh.

---

Dokumen ini adalah catatan audit implementasi, bukan pengganti spesifikasi produk. Perbarui dokumen setiap kali temuan diperbaiki atau batasan integrasi berubah.


## 3.2 Konsistensi identitas email dan penghapusan pelanggan (3 Desember 2026)

- Pemeriksaan email pendaftaran mandiri mencakup tabel `users` dan `pelanggan`, termasuk data pelanggan lama yang belum memiliki akun; perbandingan mengabaikan kapitalisasi dan spasi tepi.
- Pembuatan pelanggan melalui admin dan perubahan email pelanggan memakai pemeriksaan yang sama, dengan pengecualian akun/pelanggan yang sedang diperbarui.
- Indeks unik case-insensitive pada `users` dan `pelanggan` mencegah duplikasi email dalam masing-masing tabel pada tingkat database.
- Penghapusan permanen pelanggan dinonaktifkan melalui service karena histori tagihan, pembayaran, keluhan, dan ledger harus dipertahankan. Operator diarahkan mengubah status pelanggan menjadi nonaktif; alur status menonaktifkan akun Warga tertaut dan mencabut sesi.
- Indeks lintas tabel tidak dapat menjadikan pasangan `users`–`pelanggan` satu constraint unik biasa; validasi aplikasi tetap mengecualikan pasangan akun-pelanggan yang memang saling tertaut.


## 3.3 Perbaikan pemeriksaan TypeScript pada build Vercel (3 Desember 2026)

- `PelangganForm` mempersempit detail validasi server sebagai record nilai tidak diketahui dan hanya menerima array pesan string; ini sesuai kontrak data validasi dan menghilangkan ketidakcocokan tipe dari `Object.entries`.
- Input nomor telepon memiliki satu atribut `maxLength` (13), konsisten dengan batas nomor telepon yang diterima.
- Halaman manajemen pengguna mengimpor formatter WIB yang sudah tersedia di `src/lib/wib.ts`.


## 3.4 Konsistensi aksi pelanggan pada antarmuka (3 Desember 2026)

- Tabel pelanggan tidak lagi mengarahkan tombol nonaktifkan ke route `/pelanggan/[id]/nonaktifkan` yang tidak tersedia. Tombol memanggil `updatePelangganStatusAction` secara langsung, menampilkan konfirmasi, lalu memperbarui daftar setelah server mengonfirmasi keberhasilan.
- Konfirmasi menjelaskan bahwa akun Warga tertaut ikut dinonaktifkan dan seluruh sesi login dicabut. Kegagalan aksi ditampilkan kepada operator; tombol dinonaktifkan selama permintaan berjalan.
- Tidak ada aksi hapus permanen di antarmuka. Server action dan service penghapusan yang selalu menolak telah dihapus agar kontrak API tidak menawarkan operasi yang tidak didukung. Pelanggan dipertahankan melalui perubahan status menjadi nonaktif.


## 3.5 Penyempitan tipe hasil pembuatan pelanggan (3 Desember 2026)

- Pemeriksaan properti `nomorPelanggan` pada hasil server action tidak cukup hanya dengan operator `in`, karena TypeScript tetap menganggap nilainya `unknown`.
- Navigasi setelah pembuatan pelanggan kini juga memvalidasi `typeof result.nomorPelanggan === 'string'` sebelum nilai diberikan ke `encodeURIComponent`. Ini menghilangkan argumen bertipe `unknown` pada pemeriksaan TypeScript tanpa mengubah alur hasil aksi.


## 3.6 Dokumentasi akses per role (3 Desember 2026)

- Dibuat direktori `docs/roles/` dengan satu dokumen untuk setiap role domain: Pelindung, Ketua, Sekretaris, Bendahara, Seksi Iuran, Seksi Operasional, Seksi Penyuluhan, dan Warga.
- Setiap dokumen memetakan permission eksplisit dari `ROLE_PERMISSIONS`, modul/fungsi yang terkait, batasan, menu sidebar yang benar-benar ditampilkan oleh `DashboardLayout`, dan referensi source code.
- Indeks role mencatat perbedaan filter menu dengan permission baca/verifikasi pada beberapa modul: Tagihan, Pembayaran, Tunggakan, Setoran, dan Kas. Temuan tersebut didokumentasikan sebagai kondisi aktual dan tidak diubah pada pekerjaan dokumentasi ini.
- Dokumentasi bersumber dari inspeksi source code. Login dan pengujian runtime seluruh role belum dijalankan; karena itu dokumen tidak menyatakan hasil uji akses end-to-end.


## 3.7 Penyelarasan navigasi dan akses halaman berdasarkan permission (3 Desember 2026)

- Menambahkan helper `hasAnyPermission` agar menu modul dapat ditampilkan jika role memiliki salah satu permission relevan.
- Menu Tagihan, Pembayaran, Tunggakan, Setoran, dan Kas kini menggunakan kombinasi permission baca dan/atau workflow yang sesuai dengan guard halaman dan kebutuhan modul.
- Halaman daftar Setoran sebelumnya hanya memeriksa sesi dan `dashboard.baca`, sementara daftar server action sendiri mensyaratkan `setoran.ajukan` atau `setoran.verifikasi`. Guard halaman kini menerapkan syarat yang sama sehingga role lain tidak dapat membuka halaman Setoran.
- Detail Setoran dan halaman tambah Setoran sudah memiliki pemeriksaan role tersendiri; operasi verifikasi dan pengajuan tetap diperiksa pada server action.
- Matriks RBAC mendapat pengujian untuk helper any-permission. Pengujian belum dijalankan pada lingkungan lokal dalam sesi ini.
- Tidak ada perubahan terhadap matriks permission bisnis `ROLE_PERMISSIONS`; perubahan hanya menyelaraskan navigasi dan guard route dengan permission yang sudah ada.
