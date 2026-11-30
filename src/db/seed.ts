/**
 * @deprecated This legacy seed is disabled.
 *
 * It truncates application tables, uses placeholder NIK encryption values,
 * and targets the obsolete verification_tokens table. Do not run it against
 * Neon, Preview, or Production. Create a reviewed, non-destructive seed plan
 * for a disposable development database before reintroducing seed support.
 */
console.error(
  'Database seed is disabled: the legacy script is destructive and incompatible with the current schema. No database changes were made.'
);
process.exitCode = 1;
