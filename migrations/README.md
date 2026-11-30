# Database migrations

Migration files in this directory are applied in lexical order by `pnpm db:migrate`.

## Baseline

`0000_initial_schema.sql` creates the complete application schema from
`src/db/schema/index.ts` and enum values from `src/lib/domain/index.ts`.
It includes Better Auth tables (`users`, `sessions`, `accounts`, `verifications`)
and setoran reconciliation fields.

## Safety behavior

The migration runner:
- requires `DATABASE_URL_UNPOOLED` or `DATABASE_URL` (prefers the unpooled URL);
- takes a PostgreSQL advisory lock;
- stores applied migration names and SHA-256 checksums in `_e_resik_migrations`;
- executes each migration in its own transaction;
- refuses to apply the baseline if application tables or application enum types
  already exist without migration history.

That refusal is intentional. The previous `scripts/init-db.ts` schema differs
from the current Drizzle schema (enum values, table columns, and Better Auth
accounts/verifications). Existing Neon databases must be inspected and assigned
a reviewed baseline/upgrade plan before running migrations. Do not drop tables
or use `db:push` to force a schema change on production data.

## Run

After backing up and confirming that the target database is empty:

```sh
pnpm db:migrate
```

Do not run `pnpm db:seed` against production; seed scripts may reset or replace
application data.
