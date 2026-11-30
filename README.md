# E-RESIK-TELUK

Sistem Manajemen Retribusi Sampah Kelurahan Teluk

## 📋 Prasyarat

- Node.js >= 22.0.0
- pnpm >= 9.0.0
- Docker & Docker Compose (untuk PostgreSQL lokal)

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

Edit `.env.local` dan sesuaikan nilai-nilai berikut:

- `BETTER_AUTH_SECRET`: Generate dengan `openssl rand -base64 32`
- `ENCRYPTION_KEY`: Generate dengan `openssl rand -base64 32` (harus 32 byte = 44 karakter base64)
- `CRON_SECRET`: Generate dengan `openssl rand -base64 32`

### 3. Jalankan Database Lokal

```bash
pnpm db:up
```

Ini akan memulai PostgreSQL 16 di port 5432 dan pgAdmin di port 5050.

### 4. Jalankan Migrasi Database

```bash
pnpm db:migrate
```

### 5. Seed Data Awal

```bash
pnpm db:seed
```

### 6. Jalankan Development Server

```bash
pnpm dev
```

Aplikasi akan berjalan di `http://localhost:3000`.

## 👤 Akun Default (Setelah Seed)

| Peran       | Email                          | Password    |
| ----------- | ------------------------------ | ----------- |
| Super Admin | superadmin@e-resik-teluk.local | password123 |
| Admin       | admin@e-resik-teluk.local      | password123 |
| Petugas 1   | petugas1@e-resik-teluk.local   | password123 |
| Petugas 2   | petugas2@e-resik-teluk.local   | password123 |

## 🛡️ Pemeriksaan Database yang Aman

Pemeriksaan `pnpm check:db` menghapus dan membangun ulang skema database target, lalu menjalankan seed. Karena itu, skrip hanya menerima database PostgreSQL lokal dengan nama yang berakhiran `_test` atau `_ci`.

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

# E2E Tests (memerlukan dev server berjalan)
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
│   ├── (portal)/          # Route group untuk portal warga
│   ├── api/               # API Routes
│   │   ├── auth/          # Better Auth endpoints
│   │   ├── cron/          # Cron job endpoints
│   │   └── health/        # Health check
│   ├── globals.css        # Global styles
│   ├── layout.tsx         # Root layout
│   └── page.tsx           # Home page
├── components/
│   └── ui/                # shadcn/ui components
├── db/                    # Database layer
│   ├── schema/            # Drizzle schemas
│   ├── index.ts           # Database connection
│   └── seed.ts            # Seed script
├── lib/                   # Utilities & constants
│   ├── domain/            # Domain enums & labels
│   ├── auth.ts            # Better Auth config
│   ├── config.ts          # App configuration
│   ├── crypto.ts          # Encryption utilities
│   ├── env.ts             # Environment validation
│   ├── redact.ts          # Redaction utilities
│   ├── rupiah.ts          # Rupiah formatting
│   ├── utils.ts           # General utilities
│   └── wib.ts             # WIB timezone utilities
├── middleware.ts          # Next.js middleware
└── server/                # Server-side code
    └── services/          # Business logic services
```

## 🔧 Scripts Tersedia

| Script              | Deskripsi                       |
| ------------------- | ------------------------------- |
| `pnpm dev`          | Jalankan development server     |
| `pnpm build`        | Build untuk production          |
| `pnpm start`        | Jalankan production server      |
| `pnpm lint`         | Jalankan ESLint                 |
| `pnpm typecheck`    | Jalankan TypeScript check       |
| `pnpm format:check` | Cek format dengan Prettier      |
| `pnpm format:write` | Perbaiki format dengan Prettier |
| `pnpm test`         | Jalankan Vitest                 |
| `pnpm test:e2e`     | Jalankan Playwright E2E         |
| `pnpm db:up`        | Start PostgreSQL lokal          |
| `pnpm db:down`      | Stop PostgreSQL lokal           |
| `pnpm db:studio`    | Buka Drizzle Studio             |
| `pnpm db:generate`  | Generate migrasi                |
| `pnpm db:migrate`   | Jalankan migrasi                |
| `pnpm db:push`      | Push schema ke database         |
| `pnpm db:seed`      | Seed data awal                  |

## 🌍 Environment Variables

Lihat `.env.example` untuk daftar lengkap variabel environment.

### Variabel Wajib (Development)

- `DATABASE_URL` - Connection string PostgreSQL
- `DATABASE_URL_UNPOOLED` - Connection string untuk migrasi
- `BETTER_AUTH_SECRET` - Secret untuk Better Auth (min 32 char)
- `ENCRYPTION_KEY` - Key enkripsi AES-256-GCM (32 byte base64)
- `CRON_SECRET` - Secret untuk cron jobs (min 32 char)

### Variabel Produksi (Tambahan)

- `DB_DRIVER=neon` - Gunakan Neon driver
- `STORAGE_DRIVER=blob` - Gunakan Vercel Blob
- `NOTIF_DRIVER=provider` - Gunakan provider notifikasi
- `BLOB_READ_WRITE_TOKEN` - Token Vercel Blob
- `EMAIL_API_KEY` - API key email provider
- `WA_API_KEY` - API key WhatsApp provider

## 📚 Dokumentasi

- [PRD](docs/PRD.md) - Product Requirements Document
- [ADR](docs/adr/) - Architecture Decision Records
- [Runbook Deploy](docs/runbook/deploy-vercel.md)
- [Runbook Setup Neon](docs/runbook/setup-neon.md)

## 🔐 Keamanan

- Semua secret divalidasi di `src/env.ts`
- NIK dienkripsi dengan AES-256-GCM
- Rate limiting pada endpoint sensitif
- RBAC berbasis peran (Super Admin, Admin, Petugas, Warga)
- Audit log untuk semua perubahan keuangan

## 📝 Lisensi

Proprietary - Kelurahan Teluk
