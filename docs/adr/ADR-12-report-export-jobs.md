# ADR-12: Pemrosesan ekspor laporan berukuran besar

- Status: Accepted
- Date: 2026-12-01
- Decision owners: Product owner
- Related: FR-LAP-07, PRD Bagian 9.11, ADR-11

## Context

FR-LAP-07 mengharuskan ekspor di atas 10.000 baris diproses sebagai job, disimpan secara privat, dan memiliki tautan unduhan yang kedaluwarsa dalam 24 jam. Proyek sudah memiliki adapter penyimpanan lokal dan Vercel Blob. ADR-11 menonaktifkan scheduler otomatis sampai ada instruksi pemilik produk.

## Decision

- Permintaan ekspor menghitung jumlah baris agregat di database sebelum memuat seluruh hasil.
- Ekspor hingga 10.000 baris dibuat langsung. Ekspor lebih besar dicatat pada tabel `report_export_job` dan diproses melalui endpoint worker terpisah.
- Klaim pekerjaan dilakukan dengan pembaruan status atomik dari `queued` ke `processing`, sehingga pemanggilan worker bersamaan tidak memproses pekerjaan yang sama.
- Berkas ekspor disimpan melalui `StorageAdapter`. Adapter lokal menggunakan filesystem; adapter Blob menggunakan private access dan TTL satu hari.
- Unduhan memerlukan sesi pemilik pekerjaan, permission `laporan.baca`, token HMAC yang terikat pada ID pekerjaan dan pemilik, serta pemeriksaan waktu kedaluwarsa di database.
- Tautan unduhan berlaku maksimal 24 jam sejak berkas selesai dibuat. Worker menghapus berkas lokal yang kedaluwarsa; Blob juga dikonfigurasi dengan TTL satu hari.
- Setiap permintaan, penyelesaian, kegagalan, dan unduhan ekspor dicatat di audit log tanpa menyimpan isi laporan.
- Endpoint worker dilindungi `CRON_SECRET`. Sesuai ADR-11, scheduler otomatis tidak diaktifkan. Halaman laporan memicu pemrosesan pekerjaan yang baru dibuat; endpoint worker tetap tersedia untuk pemrosesan antrean dan pembersihan operasional.

## Alternatives considered

- Mengembalikan seluruh hasil langsung dari route handler: ditolak karena konsumsi memori dan durasi meningkat seiring ukuran laporan.
- Menyimpan berkas pada URL Blob publik: ditolak karena isi laporan harus tetap privat.
- Mengaktifkan Vercel Cron: ditolak karena bertentangan dengan ADR-11 dan instruksi penjadwalan yang masih dinonaktifkan.

## Consequences

- Pekerjaan ekspor tersimpan lintas request dan dapat dipantau berdasarkan pemiliknya.
- Lingkungan Blob wajib memakai private Blob store; store publik tidak kompatibel dengan adapter private.
- Pemrosesan otomatis berkala dan pembersihan berkala tetap menunggu keputusan terpisah untuk mengaktifkan scheduler.
