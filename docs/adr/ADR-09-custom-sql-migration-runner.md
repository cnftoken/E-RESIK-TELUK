# ADR-09: Custom SQL migration runner

- Status: Accepted
- Date: 2026-12-01
- Decision owners: Engineering
- Related: ADR-08, PRD 11.5–11.6, AGENTS.md

## Context

The application requires a single migration path that always uses `DATABASE_URL_UNPOOLED`, serializes concurrent deploys, verifies immutable migration checksums, and refuses to bootstrap over an existing untracked application schema.

The repository already contains reviewed, plain-SQL migrations in `migrations/` and a runner that implements these safeguards. In parallel, package scripts exposed Drizzle Kit `migrate`, `generate`, and `push` against a separate output directory. Those commands created a second migration history and allowed schema changes that the production runner would never apply.

## Decision

- Keep `migrations/*.sql` as the only deployable migration source.
- Use `pnpm db:migrate` (`tsx scripts/migrate.ts`) as the only migration apply command.
- Require `DATABASE_URL_UNPOOLED`; never fall back to the pooled runtime URL.
- Retain advisory locking, SHA-256 checksum verification, baseline protection, and one transaction per migration.
- Keep Drizzle Kit for schema inspection through `pnpm db:studio` only.
- Remove `db:generate`, `db:migrate:drizzle`, and `db:push` until a generation workflow can target the same reviewed migration history without bypassing these guarantees.
- Every schema change must update the Drizzle schema and add a reviewed SQL migration in the same change.

## Consequences

- There is exactly one migration apply path in local, CI, preview, and production workflows.
- SQL migrations require review and are not generated automatically.
- Drizzle Kit cannot be used to push or independently apply schema changes.
- The runner still requires disposable PostgreSQL integration tests before deployment readiness can be claimed.
