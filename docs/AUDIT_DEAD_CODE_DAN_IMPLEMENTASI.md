# Audit Dead Code dan Implementasi E-RESIK Teluk

Tanggal audit: 2 Desember 2026  
Cakupan: branch `main`, kode aplikasi, service, server action, skema Drizzle, migrasi, README, dan dokumentasi fitur.

## 1. Batas audit

Repository tidak memiliki `AGENTS.md`, `PRD.md`, maupun `docs/PRD.md`. Karena itu, audit ini membandingkan perilaku kode aktif dengan skema database, migrasi, matriks permission, pengujian yang tersedia, README, dan dokumentasi fitur. Kesesuaian terhadap persyaratan PRD eksternal belum dapat dipastikan.

Audit dilakukan melalui pembacaan source repository. Perintah lokal seperti lint, typecheck, unit test, integration test, E2E, dan build belum dijalankan dari lingkungan ini. Status CI dan deployment dicatat terpisah di bagian verifikasi.

## 2. Temuan dan perbaikan

| Prioritas | Temuan                                                                                                                                                                                                          | Perbaikan                                                                                                                                                                                                                                |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kritis    | Sekretaris dapat mengundang role istimewa dan menonaktifkan akun Ketua/Bendahara/Pelindung. Pemeriksaan permission umum tidak membatasi role target.                                                            | Ditambahkan kebijakan `canInviteRole` dan `canManageUserRole`. Pemeriksaan dilakukan pada server action/service, opsi form disaring, dan otorisasi inviter diperiksa ulang ketika undangan diterima.                                     |
| Tinggi    | Alur undangan lama memungkinkan akun warga dibuat terpisah dari pendaftaran pelanggan dan kemudian ditautkan.                                                                                                   | Pendaftaran pelanggan mandiri kini membuat akun dan data pelanggan aktif sekaligus. Undangan dibatasi untuk akun pengurus; penerimaan undangan warga lama dan penautan pelanggan ditolak.                                           |
| Sedang    | Form tambah pelanggan administrasi masih meminta nomor pelanggan manual.                                                                                                                                        | Nomor pelanggan pada pembuatan data pelanggan administrasi juga dibuat dari nomor telepon `08`; pada edit, nomor pelanggan tetap read-only dan tidak berubah ketika telepon diperbarui.                                             |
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

### Penautan akun warga

1. Permohonan warga tetap dapat disetujui walaupun nomor pelanggan tidak cocok.
2. Akun aktif yang belum tertaut ditampilkan pada halaman manajemen pengguna.
3. Administrator memilih pelanggan aktif yang belum memiliki akun.
4. Server memastikan akun target adalah warga aktif, akun belum memiliki relasi pelanggan, dan pelanggan masih aktif serta belum tertaut.
5. Penautan dan audit dilakukan dalam satu transaksi.

### Setoran dan buku kas

1. Setoran diajukan untuk periode berjalan.
2. Bendahara memverifikasi setoran atau meminta perbaikan.
3. Permintaan perbaikan mengosongkan nominal fisik sehingga petugas dapat mengirim ulang.
4. Buku kas hanya dapat ditutup setelah tidak ada setoran berstatus diajukan.
5. Perhitungan pemasukan memakai nominal fisik yang diverifikasi, termasuk setoran berstatus selisih.
6. Buku kas yang dibuka kembali dapat menerima transaksi dan ditutup ulang.
7. Transaksi manual dicatat melalui `/kas/[id]/transaksi/tambah`; server menolak nominal nol, negatif, desimal, lebih dari 15 digit, jenis transaksi di luar pemasukan/pengeluaran, dan referensi yang tidak berpasangan.

## 4. Implementasi yang masih belum lengkap

Hal berikut belum diklaim sebagai fitur aktif:

- **Email dan pemulihan kata sandi:** belum ada provider/callback pengiriman email. Halaman lupa kata sandi sekarang menyatakan keterbatasan tersebut.
- **Notifikasi email/WhatsApp:** konfigurasi operasional masih `NOTIF_DRIVER=dry-run`; adapter provider dan pengiriman nyata belum tersedia.
- **Payment gateway:** pembayaran masih dicatat oleh petugas; integrasi gateway tidak tersedia.
- **Pencatatan kas manual:** form dan validasi nominal sudah tersedia. Transaksi referensi eksternal belum mempunyai selector khusus di UI dan hanya dapat diisi melalui request yang memenuhi validasi pasangan ID/tipe.
- **Scheduler ekspor otomatis:** scheduler dinonaktifkan sesuai dokumentasi repository. Job ekspor dipicu oleh permintaan ekspor atau worker manual.
- **Spesifikasi formal:** PRD dan AGENTS tidak tersedia dalam repository, sehingga audit kesesuaian terhadap dokumen tersebut memerlukan sumber dokumen yang benar.
- **Data awal:** tidak ada seed domain. Database perlu disiapkan melalui prosedur organisasi dan migrasi yang telah direview.

## 5. Verifikasi dan risiko tersisa

- Pengujian unit baru untuk kebijakan penetapan role ditambahkan pada `src/lib/__tests__/rbac-matrix.test.ts`.
- Tidak ada klaim bahwa lint, typecheck, test suite, integration test, E2E, atau build lokal telah berhasil; semua itu belum dijalankan dari lingkungan audit.
- CI GitHub dijalankan pada setiap push. Karena workflow menggunakan `cancel-in-progress`, commit beruntun membatalkan run sebelumnya; hasil akhir harus dibaca dari run untuk commit HEAD terbaru.
- Deployment Vercel dapat gagal karena kuota deployment harian akun/proyek. Kegagalan kuota bukan bukti bahwa build source berhasil atau gagal; deployment production harus diverifikasi setelah kuota tersedia.
- Query invariant telah diselaraskan dengan skema aktif melalui inspeksi source dan migrasi, tetapi perlu dikonfirmasi lagi oleh integration test pada PostgreSQL 18 dengan dataset uji yang mencakup pembayaran multi-alokasi, kredit, setoran selisih, dan pembukaan kembali buku kas.

## 6. Area yang perlu dipantau pada audit berikutnya

- Uji konkurensi undangan dan penautan pelanggan dengan dua request paralel.
- Uji cashbook close/reopen dengan setoran diverifikasi, setoran selisih, setoran pending, dan transaksi manual.
- Uji seluruh query I-1 sampai I-7 pada database disposable yang berisi skenario valid dan invalid.
- Audit ulang semua server action terhadap permission dan pembatasan cakupan wilayah.
- Audit pemakaian komponen UI dan helper lain dengan hasil lint/typecheck serta analisis import statis penuh.

---

Dokumen ini adalah catatan audit implementasi, bukan pengganti spesifikasi produk. Perbarui dokumen setiap kali temuan diperbaiki atau batasan integrasi berubah.
