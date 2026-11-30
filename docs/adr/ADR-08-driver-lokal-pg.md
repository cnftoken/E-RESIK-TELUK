# ADR-08: PostgreSQL lokal sebagai adapter database pengembangan

- Status: Diterima untuk implementasi lokal; belum mengubah pilihan database deploy.
- Tanggal: 30 November 2026
- Mengacu pada: PRD Bagian 5.1–5.5 dan 11.5

## Konteks

PRD menetapkan Neon Serverless Postgres sebagai database deploy. Agar pengembangan dan pengujian dapat berjalan tanpa akun atau koneksi layanan eksternal, AGENTS.md Bagian 5.1–5.2 mewajibkan adapter lokal berbasis PostgreSQL Docker dan driver `pg`. Keputusan ini merupakan pelengkap eksplisit terhadap ADR-04 dan ADR-05, bukan penggantian Neon pada lingkungan deploy.

## Keputusan

- Lingkungan lokal dan test menggunakan PostgreSQL 16 melalui Docker Compose, `pg`, dan Drizzle node-postgres.
- Lingkungan deploy menggunakan Neon Serverless Postgres melalui `@neondatabase/serverless` dan Drizzle neon-serverless.
- Pemilihan adapter hanya melalui `DB_DRIVER`, dengan default lokal `pg`.
- Runtime membaca `DATABASE_URL`; migrasi membaca `DATABASE_URL_UNPOOLED` dan wajib gagal jika variabel itu tidak tersedia.
- Koneksi pool dibatasi dan query memiliki statement timeout.
- Suite integrasi database yang sama harus dapat dijalankan terhadap kedua adapter sebelum integrasi Neon dinyatakan selesai.

## Alternatif

1. Menggunakan Neon untuk seluruh lingkungan: ditolak karena bertentangan dengan persyaratan pengembangan tanpa koneksi layanan.
2. Menggunakan SQLite lokal: ditolak karena tidak merepresentasikan perilaku PostgreSQL, enum, lock, dan transaksi yang dibutuhkan.
3. Menggunakan PostgreSQL lokal dengan driver Neon: tidak dipilih karena adapter Neon tidak ditujukan untuk koneksi lokal TCP standar.

## Konsekuensi

- Docker Compose mem-pin PostgreSQL 16.
- Migrasi SQL harus kompatibel dengan PostgreSQL 16 dan Neon.
- CI lokal harus menjalankan migrasi dan pengujian integritas pada PostgreSQL sungguhan.
- Setiap perubahan adapter Neon harus ditinjau terhadap dokumentasi resmi Neon dan diuji dengan suite integrasi yang sama.

## Batasan

ADR ini tidak memberi izin untuk membuat, mengubah, atau menghapus resource Vercel/Neon. Tidak ada database eksternal yang disentuh oleh keputusan ini.
