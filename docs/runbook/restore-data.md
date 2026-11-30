# Runbook: pemulihan database

Acuan: PRD NFR-07, 7.6, 11.12, dan 15 (R-05, R-10, R-14).

## Sasaran pemulihan

- RPO maksimum: 1 jam melalui point-in-time restore Neon.
- RTO maksimum: 4 jam.
- Backup logis mingguan harus disimpan di luar Vercel dan Neon.
- Pemulihan Production tidak boleh dicoba pertama kali langsung pada database aktif.

## Kondisi saat ini

Runbook prosedural tersedia, tetapi backup offsite otomatis dan latihan restore terverifikasi belum tersedia. Jangan menyatakan target RPO/RTO terpenuhi sebelum PITR Neon dan backup logis offsite benar-benar dikonfigurasi serta latihan restore berhasil.

## Sumber pemulihan

1. **Neon point-in-time restore** untuk pemulihan granular sampai titik waktu yang tersedia pada plan/konfigurasi Neon.
2. **Backup logis PostgreSQL** dalam format custom `pg_dump -Fc`, disimpan pada penyimpanan terpisah dengan enkripsi server-side, checksum, dan kebijakan retensi.
3. **Git repository** untuk versi migrasi dan aplikasi. Repository bukan pengganti backup database.

## Prosedur latihan restore (wajib dilakukan pada target terisolasi)

1. Catat insiden, waktu target pemulihan dalam UTC, alasan pemulihan, dan operator.
2. Pilih snapshot/backup yang akan diuji. Verifikasi checksum SHA-256 sebelum restore.
3. Buat database atau branch pemulihan terisolasi. Jangan menunjuk koneksi aplikasi Production ke target ini.
4. Untuk backup logis, gunakan PostgreSQL client versi mayor yang kompatibel:
   ```sh
   pg_restore --list backup.dump
   createdb e_resik_restore_test
   pg_restore --no-owner --no-acl --dbname="$RESTORE_DATABASE_URL" backup.dump
   ```
   `RESTORE_DATABASE_URL` harus mengarah ke database baru yang disposable. Jangan menambahkan `--clean` pada database yang sudah berisi data.
5. Untuk PITR Neon, buat branch pemulihan dari timestamp yang dipilih melalui Neon Console. Jangan menimpa branch Production.
6. Jalankan inspeksi schema, enum, constraint, indeks, extension, trigger, dan histori migrasi.
7. Jalankan suite integrasi yang relevan serta rekonsiliasi keuangan. Verifikasi jumlah pelanggan, tagihan, pembayaran, alokasi, setoran, kas, dan audit log; gunakan agregat tanpa menyalin NIK ke laporan.
8. Cocokkan saldo dan total per wilayah/periode dengan sumber rekonsiliasi yang disetujui Bendahara.
9. Catat durasi aktual, titik pemulihan aktual, data yang hilang (jika ada), dan hasil seluruh pemeriksaan.
10. Hapus target latihan hanya setelah bukti hasil disimpan dan dipastikan bukan target Production.

## Pemulihan Production

1. Dapatkan persetujuan pemilik produk dan penanggung jawab keuangan.
2. Hentikan sementara seluruh penulisan aplikasi dan cron.
3. Buat branch pemulihan PITR atau database baru dari backup yang telah diverifikasi.
4. Jalankan pemeriksaan schema dan rekonsiliasi yang sama dengan latihan.
5. Pilih target yang tervalidasi. Ubah koneksi aplikasi melalui prosedur perubahan environment yang disetujui; jangan menaruh URL di Git atau log.
6. Deploy/rollback aplikasi ke versi yang kompatibel dengan schema hasil pemulihan.
7. Buka akses tulis hanya setelah Ketua dan Bendahara menyetujui rekonsiliasi.
8. Simpan catatan insiden dan lakukan analisis akar masalah.

## Kriteria selesai

- [ ] Checksum cocok.
- [ ] Database dapat dibuka dan semua objek schema yang diharapkan tersedia.
- [ ] Seluruh invariant keuangan I-1 sampai I-7 lulus.
- [ ] Tidak ada pembayaran, alokasi, setoran, atau audit log yang hilang tanpa rekonsiliasi tertulis.
- [ ] Akses warga dan petugas sesuai RBAC serta wilayah.
- [ ] Durasi pemulihan dan titik data terakhir tercatat.
