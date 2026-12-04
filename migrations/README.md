# Database migrations

Migration files in this directory are applied in lexical order by `pnpm db:migrate`.

The baseline `outbox_notifikasi` table is retained for compatibility with existing databases.
Notification writers and workers are not part of the active application; do not enqueue or
process rows from this legacy table.

## Baseline

`0000_initial_schema.sql` creates the complete application schema from
`src/db/schema/index.ts` and enum values from `src/lib/domain/index.ts`.
It creates the original application tables and Better Auth tables (`users`, `sessions`, `accounts`, `verifications`). Later migrations add reconciliation, constraints, normalized payment allocations, customer credit ledger, payment status/methods, and database-enforced financial invariants.

## Safety behavior

The migration runner:

- requires `DATABASE_URL_UNPOOLED`; pooled runtime URLs are never accepted for migrations;
- takes a PostgreSQL advisory lock;
- stores applied migration names and SHA-256 checksums in `_e_resik_migrations`;
- executes each migration in its own transaction;
- refuses to apply the baseline if application tables or application enum types
  already exist without migration history.

That refusal is intentional. The legacy schema-creation bootstrap differed from the current Drizzle schema (enum values, table columns, and Better Auth accounts/verifications), so that obsolete schema bootstrap has been removed. It is distinct from `pnpm db:bootstrap-admin`, which only creates the first explicitly configured Ketua login after migrations; it does not seed domain data or alter an existing account. No domain seed command is exposed until a reviewed, non-destructive seed satisfies PRD invariants I-1 through I-7. Existing Neon databases must be inspected and assigned
a reviewed baseline/upgrade plan before running migrations. Do not drop tables
or use `db:push` to force a schema change on production data.

## Payment ledger migration notes

- `0004` creates `pembayaran_alokasi`, append-only `kredit_ledger`, `setoran_pembayaran`, and a reconciliation queue for legacy payments.
- Historical allocations are deliberately not inferred from the old `pembayaran.tagihan_id`: the previous application updated multiple invoice balances without persisting the split. Legacy payments are flagged for manual reconciliation, and their cancellation is blocked.
- `0005` adds PRD payment methods and explicit active/cancelled status.
- `0006` prevents mutation of financial payment fields and allocations, and defers a database constraint that requires allocations plus net credit to equal the received payment amount.
- `0007` enforces at most one unsubmitted daily cash deposit per officer using the WIB calendar date. It refuses to proceed if duplicate active deposits already exist; reconcile those records instead of deleting them.
- `0008` snapshots pre-ledger invoice balances and enforces `dibayar = historical balance + allocations - reversals`. Payment allocation reversals are immutable, must exactly match their original allocation, and every cancelled payment must reverse all allocations. Legacy payments remain blocked until reconciled.
- `0009` converts the legacy `belum_bayar` status to PRD `terbit` and adds the `draft` lifecycle state. The unused legacy enum value is removed by replacing the enum type, not merely appended.
- `0010` aligns the data foundation with PRD Bagian 7: replaces the four legacy roles with the eight PRD roles (Bagian 4.1), replaces the legacy setoran status set with the PRD set (Bagian 7.3), renames the misspelled `dibatalakan` enum value to `dibatalkan` with `RENAME VALUE`, converts `pelanggan_status` to the PRD set, adds `tarif.diusulkan_oleh` and `tarif.dasar_hukum`, creates `periode_kunci`, `job_run`, and `permintaan_persetujuan`, and adds the missing foreign keys on core relations (Bagian 7.4).

- `0016` adds the persistent `report_export_job` queue, ownership relation, format/status constraints, and indexes for queue processing and 24-hour file retention.
- `0017` adds a per-user persistent export rate-limit window. One new export request is accepted per user every 15 minutes; PostgreSQL atomic upsert enforces the limit across concurrent application instances.
- `0019` links each resident account to at most one customer and each customer to at most one pending invitation.
- `0020` adds the target region used to scope published transport schedules in the resident portal.
- `0021` adds manual transport resources/schedules, realizations, operational issues, and categorized public education activities with participant records.
  Operational photos are private, limited to five JPEG/PNG/WebP files per record, and limited to 5 MB each.
- `0026` adds keyed hashes for NIK and phone numbers so self-registration can reject duplicate identities without storing searchable plaintext NIK values. Legacy rows without hashes are checked through the encrypted NIK and existing phone fields at registration time.
- `0027` adds Better Auth Admin plugin fields to users and sessions. The plugin is restricted to Ketua and Sekretaris roles and enables administrator-assisted customer password resets.
- `0028` enforces case-insensitive unique email indexes for user accounts and customer records. Apply it only through `pnpm db:migrate`, which records the migration checksum in `_e_resik_migrations`.
- `0029` ensures the resident-registration review-state and attempt-counter constraints exist on databases created from the migration history. It adds only missing constraints and rejects pre-existing invalid rows instead of rewriting them.
- `0030` adds the customer service lifecycle, separate service activation and billing start dates, and preserves current active customers by backfilling their existing registration date. New customers start in `menunggu_aktivasi` and are excluded from invoice generation until explicitly activated.
- `0031` adds append-only expense records for operational spending, monthly salary/honor payments, and other expenses. Each record is linked atomically to an outgoing cash-book journal transaction, with period, positive-amount, salary-recipient uniqueness, and referential constraints.
- `0032` adds an optional region assignment to operational vehicles. Existing vehicles remain unassigned until the Ketua maps them; region-bound operational users can only list, activate, or schedule vehicles assigned to their own region.
- `0033` classifies complaints into billing/payment, transport/cleanliness, and general/administrative categories. Server-side routing limits each section to its assigned category; legacy complaints default to general/administrative.
- `0034` creates follow-up history for arrears collection, linked to the arrears record and the staff account that recorded each contact.
- `0035` adds the append-only database trigger for arrears follow-up history. Do not edit an applied migration; subsequent changes belong in a new migration.

## Run

After backing up and confirming that the target database is empty:

```sh
pnpm db:migrate
```

Belum ada perintah seed. Seed baru boleh ditambahkan setelah model domain dan invariant I-1 sampai I-7 selaras dengan PRD serta seluruh data seed dapat dibuat secara non-destruktif pada database lokal disposable.

## Satu jalur migrasi

Sesuai ADR-09 dan PRD 11.6, hanya `pnpm db:migrate` yang boleh menerapkan migrasi. Drizzle Kit dipakai untuk inspeksi melalui `pnpm db:studio`; jangan memakai `drizzle-kit migrate`, `drizzle-kit generate`, atau `drizzle-kit push` karena tidak terhubung ke histori checksum runner.
