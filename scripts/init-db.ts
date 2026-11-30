/**
 * @deprecated Use `pnpm db:migrate`.
 *
 * This legacy bootstrap used a schema that drifted from src/db/schema/index.ts.
 * It is intentionally disabled so it cannot create an incompatible Neon schema.
 */
console.error(
  'scripts/init-db.ts is deprecated and disabled. Use "pnpm db:migrate" after verifying the target database is empty or has an approved baseline plan.'
);
process.exitCode = 1;
