# ADR-14: Neon pooled connection startup parameters

- Status: Accepted
- Date: 2026-12-02
- Decision owners: Engineering
- Related: PRD 11.5, AGENTS.md 5.2 and 5.5, ADR-09

## Context

Production runtime uses Neon's pooled connection URL through PgBouncer in transaction mode. The shared PostgreSQL pool configuration sent `options: '-c statement_timeout=15000'` in the PostgreSQL startup packet. Neon PgBouncer does not support `statement_timeout` as a startup parameter and rejects the connection with SQLSTATE `08P01`.

Neon's official connection troubleshooting documentation states that this error occurs when a pooled connection sends unsupported startup options. Supported startup parameters are limited to the documented PgBouncer tracking set. The direct connection is intended for migrations and administrative session-level work, not application traffic.

## Decision

- Remove the `options` startup parameter from the shared runtime pool configuration.
- Preserve the client pool limit, idle timeout, and connection acquisition timeout.
- Continue using the pooled `DATABASE_URL` for runtime and `DATABASE_URL_UNPOOLED` for migrations.
- Do not move runtime traffic to the direct endpoint as a workaround.
- Do not claim a 15-second server-side statement timeout on pooled connections. Any future query execution limit must use a mechanism verified to work with Neon's transaction pooling.

## Consequences

- Neon pooled connections no longer fail during startup because of the unsupported `statement_timeout` option.
- Pool size and connection acquisition remain bounded.
- The previous 15-second statement timeout is no longer configured at connection startup; query-level timeout behavior must be designed and tested separately before reintroducing it.
- Production verification must include an actual application database query, not only a successful Vercel build or deployment status.

## References

- [Neon: Unsupported startup parameter](https://neon.com/docs/connect/connection-errors#unsupported-startup-parameter)
- [Neon: Connection pooling](https://neon.com/docs/connect/connection-pooling)
