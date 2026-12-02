# KPP MULIA SEJATI

<small>by E-RESIK-TELUK</small>

Sistem Manajemen Retribusi Sampah Kelurahan Teluk

## 📋 Prasyarat

- Node.js 22.22.2 atau lebih baru pada major 22 (ditetapkan melalui `.nvmrc`, `.node-version`, dan `engines.node`)
- pnpm 9.12.0 (dipin melalui `packageManager`)
- Docker & Docker Compose (untuk PostgreSQL lokal)

Persyaratan runtime Node ditetapkan di `package.json`; versi alat bangun (Next.js, React, TypeScript, ESLint, Prettier, Vitest, Playwright, Drizzle Kit, tsx) dipin di `package.json` dan `pnpm-lock.yaml`. Node.js minimum adalah 22.22.2 karena kebutuhan dependency; penggunaan versi lebih baru tetap dibatasi pada major 22. `.npmrc` menegakkan `engine-strict=true` untuk Node dan `package-manager-strict=true` untuk pnpm. Gunakan `nvm use` (atau `fnm`/`volta`) agar Node.js 22.22.2 aktif sebelum menjalankan perintah apa pun.

## 🚀 Menjalankan Secara Lokal

### 1. Clone dan Install Dependensi

```bash
git clone <repository-url>
cd E-RESIK-TELUK
pnpm install
```

### 2. Konfigurasi Environment

```bash
cp .env.example .env.local
```

Isi variabel pada `.env.local` sesuai lingkungan lokal. Gunakan nilai berikut untuk variabel non-rahasia:

- `NODE_ENV`: `development`
- `NEXT_PUBLIC_APP_URL` dan `BETTER_AUTH_URL`: `http://localhost:3000`
- `APP_TIMEZONE`: `Asia/Jakarta`
- `DB_DRIVER`: `pg`
- `STORAGE_DRIVER`: `local`
- `NOTIF_DRIVER`: `dry-run`
- `LOG_LEVEL`: `info`
- `DATABASE_URL` dan `DATABASE_URL_UNPOOLED`: URL PostgreSQL lokal dari Docker Compose
- `BETTER_AUTH_SECRET`: Generate dengan `openssl rand -base64 32`
- `ENCRYPTION_KEY`: Generate dengan `openssl rand -base64 32`; hasil decode wajib tepat 32 byte
- `CRON_SECRET`: Generate dengan `openssl rand -base64 32` untuk Vercel Preview dan Production; tidak wajib di lokal
- Untuk lokal, `STORAGE_DRIVER=local` dan `NOTIF_DRIVER=dry-run`; token Blob dan key provider boleh kosong.
- Untuk Vercel Preview, gunakan `STORAGE_DRIVER=blob`, `BLOB_READ_WRITE_TOKEN`, `CRON_SECRET`, dan `NOTIF_DRIVER=dry-run`; jangan isi `EMAIL_API_KEY` atau `WA_API_KEY`.
- Untuk Vercel Production saat ini, pertahankan `NOTIF_DRIVER=dry-run`. Adapter pengiriman provider belum siap untuk pengiriman operasional; jangan mengatur `provider` atau menganggap notifikasi eksternal terkirim sebelum implementasi dan pengujiannya tersedia.
- `SENTRY_DSN` opsional.

### 3. Jalankan Database Lokal

```bash
pnpm db:up
```

Ini akan memulai PostgreSQL 18 di port 5432, sama dengan versi mayor Neon Production. Database lokal menggunakan kredensial pengembangan yang hanya boleh dipakai di mesin lokal.

### 4. Jalankan Migrasi Database

```bash
pnpm db:migrate
```

### 5. Setup Akun Ketua Pertama

Tidak ada perintah seed untuk mengisi data domain. Setelah migrasi berhasil dan development server berjalan, buka `/setup` untuk membuat akun Ketua pertama. Halaman ini hanya tersedia jika belum ada pengguna. Warga dapat mengajukan akun melalui `/register` memakai nomor pelanggan yang terdaftar dan berstatus aktif tanpa verifikasi NIK; akun tetap nonaktif sampai disetujui administrator. Pendaftaran melalui endpoint Better Auth langsung tetap ditolak, dan akun pengurus tetap dibuat melalui undangan.

Untuk setup offline, bootstrap CLI tetap tersedia sebagai alternatif eksplisit. Atur variabel berikut hanya pada environment lokal yang dituju:

```bash
SUPER_ADMIN_BOOTSTRAP=true \
SUPER_ADMIN_EMAIL=ketua@example.com \
SUPER_ADMIN_PASSWORD='<password-kuat-minimal-12-karakter>' \
SUPER_ADMIN_NAME='Ketua' \
pnpm db:bootstrap-admin
```

Bootstrap hanya membuat akun jika email belum terdaftar, menetapkan peran `KETUA`, dan menandai email terverifikasi. Jika email sudah digunakan akun dengan peran berbeda, proses berhenti tanpa mengubah akun tersebut. Jangan menyimpan password di repository atau log. Perintah ini bukan seed dan tidak membuat data contoh.

### 6. Jalankan Development Server

```bash
pnpm dev
```

Aplikasi akan berjalan di `http://localhost:3000`.

## 🛡️ Pemeriksaan Database yang Aman

Pemeriksaan `pnpm check:db` menghapus dan membangun ulang schema database target, menerapkan migrasi, lalu menguji enum, constraint, indeks, dan trigger. Pemeriksaan tidak menjalankan seed. Karena itu, skrip hanya menerima database PostgreSQL lokal dengan nama yang berakhiran `_test` atau `_ci`.

Buat database khusus untuk pengujian, lalu jalankan:

```bash
CHECK_DATABASE_URL=postgresql://e_resik:e_resik_password@localhost:5432/e_resik_teluk_test \
CHECK_DB_ALLOW_RESET=true pnpm check:db
```

Jangan isi `CHECK_DATABASE_URL` dengan URL Neon, database produksi, atau database kerja. `pnpm check:readiness` juga memerlukan kedua variabel tersebut karena menjalankan pemeriksaan database.

## 🧪 Testing

```bash
# Unit & Integration Tests
pnpm test

# Test dengan UI
pnpm test:ui

# Install browser Playwright sekali pada mesin lokal
pnpm exec playwright install

# E2E Tests (server dijalankan otomatis oleh Playwright)
pnpm test:e2e

# E2E Tests dengan UI
pnpm test:e2e:ui
```

## 🔍 Quality Gates

```bash
# Lint
pnpm lint

# Type Check
pnpm typecheck

# Format Check
pnpm format:check

# Semua Quality Gates (sebelum merge)
pnpm ci:local

# Cek Environment
pnpm check:env

# Cek Vercel Config
pnpm check:vercel

# Cek Database
pnpm check:db

# Cek Konsistensi Kode
pnpm check:consistency

# Cek Bundle Client
pnpm check:bundle

# Cek Kesiapan Deploy
pnpm check:readiness
```

## 📊 Ekspor Laporan

Ekspor CSV, XLSX, dan PDF sampai 10.000 baris dikirim langsung sebagai unduhan. Ekspor yang lebih besar disimpan sebagai pekerjaan persisten di database, diproses terpisah, dan tersedia melalui tautan privat selama 24 jam. Akses unduhan memerlukan sesi pemilik pekerjaan, permission laporan, dan tanda tangan tautan yang belum kedaluwarsa. Berkas lokal dibersihkan oleh worker; Blob memakai private store dan TTL satu hari.

Untuk lingkungan lokal, gunakan `STORAGE_DRIVER=local`. Worker juga dapat dipanggil manual dengan secret cron:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" \
  http://localhost:3000/api/cron/proses-ekspor-laporan
```

Endpoint worker dilindungi `CRON_SECRET`. Sesuai ADR-11, scheduler otomatis tetap dinonaktifkan; permintaan ekspor dari halaman laporan memicu pemrosesan job secara langsung. Untuk Blob, `STORAGE_DRIVER=blob` harus menunjuk ke Vercel Blob store bertipe **Private** dan memakai `BLOB_READ_WRITE_TOKEN`.

## 📦 Build Production

```bash
pnpm build
pnpm start
```

## 🐳 Docker

```bash
# Build image
docker build -t e-resik-teluk .

# Run container
docker run -p 3000:3000 --env-file .env.local e-resik-teluk
```

## 📁 Struktur Proyek

```
src/
├── app/                    # Next.js App Router
│   ├── (auth)/            # Route group untuk auth
│   ├── (dashboard)/       # Route group untuk dashboard
│   ├── api/               # API Routes
│   │   ├── auth/          # Better Auth endpoints
│   │   └── health/        # Health check
│   ├── globals.css        # Global styles
│   ├── layout.tsx         # Root layout
│   └── page.tsx           # Home page
├── components/
│   └── ui/                # shadcn/ui components
├── db/                    # Database layer
│   ├── adapters/          # PostgreSQL and Neon adapters
│   ├── schema/            # Drizzle schemas
│   ├── index.ts           # Database adapter selector
│   ├── pool-config.ts     # Shared pool limits and timeout
├── env.ts                 # Environment validation
├── lib/                   # Utilities & constants
│   ├── domain/            # Domain enums & labels
│   ├── auth.ts            # Better Auth config
│   ├── config.ts          # App configuration
│   ├── crypto.ts          # Encryption utilities
│   ├── redact.ts          # Redaction utilities
│   ├── rupiah.ts          # Rupiah formatting
│   ├── utils.ts           # General utilities
│   └── wib.ts             # WIB timezone utilities
├── proxy.ts               # Next.js request proxy
└── server/                # Server-side code
    └── services/          # Business logic services
```

## 🔧 Scripts Tersedia

| Script                    | Deskripsi                                                           |
| ------------------------- | ------------------------------------------------------------------- |
| `pnpm dev`                | Jalankan development server                                         |
| `pnpm build`              | Build untuk production                                              |
| `pnpm start`              | Jalankan production server                                          |
| `pnpm lint`               | Jalankan ESLint                                                     |
| `pnpm typecheck`          | Jalankan TypeScript check                                           |
| `pnpm format:check`       | Cek format dengan Prettier                                          |
| `pnpm format:write`       | Perbaiki format dengan Prettier                                     |
| `pnpm test`               | Jalankan Vitest                                                     |
| `pnpm test:e2e`           | Jalankan Playwright E2E                                             |
| `pnpm db:up`              | Start PostgreSQL lokal                                              |
| `pnpm db:down`            | Stop PostgreSQL lokal                                               |
| `pnpm db:studio`          | Buka Drizzle Studio                                                 |
| `pnpm db:migrate`         | Jalankan SQL migration dengan checksum dan koneksi unpooled         |
| `pnpm db:bootstrap-admin` | Alternatif setup offline akun Ketua pertama; bukan seed data domain |

## 🌍 Environment Variables

Lihat `.env.example` untuk daftar lengkap variabel environment.

### Variabel Wajib

- `NEXT_PUBLIC_APP_URL` - URL publik aplikasi
- `BETTER_AUTH_URL` - URL dasar Better Auth
- `BETTER_AUTH_SECRET` - Secret Better Auth (minimal 32 karakter)
- `ENCRYPTION_KEY` - Kunci AES-256-GCM (tepat 32 byte setelah decode Base64)
- `DATABASE_URL` - Koneksi pooled untuk runtime
- `DATABASE_URL_UNPOOLED` - Koneksi langsung yang wajib tersedia untuk migrasi

### Vercel Preview dan Production

- `DB_DRIVER=neon` - Gunakan Neon driver
- `STORAGE_DRIVER=blob` dan `BLOB_READ_WRITE_TOKEN` - Penyimpanan berkas Vercel Blob
- `CRON_SECRET` - Secret autentikasi cron (minimal 32 karakter)

Preview dan Production saat ini harus memakai `NOTIF_DRIVER=dry-run`; adapter provider belum siap dan pengiriman eksternal belum boleh diaktifkan. `EMAIL_API_KEY` dan `WA_API_KEY` tidak diperlukan sampai adapter masing-masing selesai. `SENTRY_DSN` opsional.

## 📚 Dokumentasi

- [PRD](docs/PRD.md) - Product Requirements Document
- [ADR-08: PostgreSQL lokal](docs/adr/ADR-08-driver-lokal-pg.md)
- [ADR-09: SQL migration runner](docs/adr/ADR-09-custom-sql-migration-runner.md)
- [ADR-10: izin pencatatan pembayaran Bendahara](docs/adr/ADR-10-pembayaran-catat-bendahara.md)
- [ADR-11: penjadwalan cron dinonaktifkan](docs/adr/ADR-11-cron-scheduling-disabled.md)
- [ADR-12: pemrosesan ekspor laporan](docs/adr/ADR-12-report-export-jobs.md)
- [ADR-13: rate limit ekspor laporan](docs/adr/ADR-13-export-rate-limit.md)
- [ADR](docs/adr/) - Architecture Decision Records
- [Runbook setup Neon](docs/runbook/setup-neon.md)
- [Runbook deploy Vercel](docs/runbook/deploy-vercel.md)
- [Runbook pemulihan data](docs/runbook/restore-data.md)
- [Runbook rotasi kunci](docs/runbook/rotasi-kunci.md)

## 🔐 Keamanan

- Semua secret divalidasi di `src/env.ts`
- NIK dienkripsi dengan AES-256-GCM
- Rate limiting pada endpoint sensitif
- Model peran domain mengacu pada delapan peran PRD: Pelindung (PL), Ketua (KT), Sekretaris (SK), Bendahara (BD), Seksi Iuran (SI), Seksi Operasional (SO), Seksi Penyuluhan dan Kesehatan (SP), dan Warga (WG). Implementasi RBAC masih perlu diselaraskan dan diuji terhadap seluruh matriks PRD sebelum operasional Production.
- Audit log bersifat append-only sesuai BR-17; identitas entitas disimpan sebagai teks agar mendukung UUID maupun kunci natural seperti `settings.umum`.

## 📝 Lisensi

Proprietary - Kelurahan Teluk
