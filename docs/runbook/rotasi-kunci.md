# Runbook: rotasi kunci enkripsi NIK

Acuan: PRD BR-22 dan 9.9, NFR-08, serta AGENTS.md Bagian 7–8.

## Status implementasi — rotasi belum didukung

**Dilarang mengganti `ENCRYPTION_KEY` pada environment yang sudah berisi NIK terenkripsi.** Implementasi saat ini hanya membaca satu `ENCRYPTION_KEY`; `key_version` dicatat tetapi fungsi dekripsi belum memilih key berdasarkan versi dan belum ada mekanisme dual-key/backfill. Mengganti nilai kunci akan membuat NIK lama tidak dapat didekripsi.

Runbook ini menetapkan prosedur aman dan kondisi penghentian. Rotasi baru boleh dijalankan setelah dukungan keyring multi-versi, migrasi bertahap, audit, dan test pemulihan tersedia.

## Persiapan wajib sebelum implementasi rotasi

- [ ] ADR disetujui untuk format keyring, penomoran versi, penyimpanan secret, dan masa transisi.
- [ ] Runtime dapat mengenkripsi dengan versi kunci aktif dan mendekripsi semua versi yang masih berlaku.
- [ ] Pengujian membuktikan ciphertext lama tetap dapat dibaca setelah kunci baru diaktifkan.
- [ ] Backfill berjalan per batch dalam transaksi terbatas, idempoten, dan dapat dilanjutkan.
- [ ] Audit mencatat jumlah baris yang diproses tanpa mencatat NIK, plaintext, ciphertext, atau key.
- [ ] Backup terverifikasi tersedia dan restore telah diuji.
- [ ] Kunci lama disimpan aman selama masa transisi dan tidak pernah ditulis ke repository.

## Urutan rotasi setelah dukungan keyring tersedia

1. Buat kunci baru dengan generator kriptografis yang disetujui. Simpan hanya di secret manager.
2. Tambahkan kunci baru sebagai versi aktif, sementara versi lama tetap tersedia untuk dekripsi.
3. Deploy kode yang dapat membaca kedua versi dan menulis menggunakan versi baru.
4. Jalankan backfill terbatas untuk mengenkripsi ulang data NIK menggunakan versi baru. Setiap batch harus idempoten dan dapat diverifikasi.
5. Periksa bahwa seluruh baris memiliki versi baru dan seluruh data dapat didekripsi serta cocok melalui verifikasi terkontrol tanpa menampilkan NIK.
6. Pertahankan kunci lama selama masa observasi dan satu siklus backup/restore yang berhasil.
7. Setelah persetujuan pemilik produk dan keamanan, hapus akses runtime ke kunci lama. Jangan menghapus salinan backup kunci lama yang diperlukan untuk memulihkan backup historis.
8. Catat versi, waktu, jumlah baris, hasil verifikasi, dan persetujuan tanpa memasukkan material kunci.

## Jika kunci diduga bocor

- Batasi akses ke secret yang terdampak dan dokumentasikan insiden.
- Jangan langsung mengganti `ENCRYPTION_KEY`; perubahan tanpa keyring akan mengunci data lama.
- Hentikan proses ekspor NIK dan lakukan penilaian dampak.
- Siapkan implementasi rotasi multi-versi sebagai perubahan keamanan prioritas tinggi.
- Ikuti kebijakan respons insiden dan kewajiban pelaporan perlindungan data pribadi.
