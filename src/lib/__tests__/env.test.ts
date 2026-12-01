import { describe, expect, it } from 'vitest';

import { envSchema } from '@/env';

const validEnvironment = {
  NODE_ENV: 'test',
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  BETTER_AUTH_URL: 'http://localhost:3000',
  BETTER_AUTH_SECRET: 'test-auth-secret-with-at-least-32-characters',
  ENCRYPTION_KEY: `${'A'.repeat(43)}=`,
  CRON_SECRET: 'test-cron-secret-with-at-least-32-characters',
};

describe('environment contract', () => {
  it('accepts a canonical 32-byte base64 encryption key', () => {
    const result = envSchema.safeParse(validEnvironment);

    expect(result.success).toBe(true);
  });

  it('rejects an encryption key that decodes to fewer than 32 bytes', () => {
    const result = envSchema.safeParse({
      ...validEnvironment,
      ENCRYPTION_KEY: `${'A'.repeat(42)}==`,
    });

    expect(result.success).toBe(false);
  });

  it('rejects a non-canonical base64 encryption key', () => {
    const result = envSchema.safeParse({
      ...validEnvironment,
      ENCRYPTION_KEY: `${'A'.repeat(42)}B=`,
    });

    expect(result.success).toBe(false);
  });

  it('requires an explicit public application URL', () => {
    const { NEXT_PUBLIC_APP_URL: _url, ...missingUrl } = validEnvironment;
    const result = envSchema.safeParse(missingUrl);

    expect(result.success).toBe(false);
  });

  it('rejects production without explicit database connection strings', () => {
    const result = envSchema.safeParse({
      ...validEnvironment,
      NODE_ENV: 'production',
    });

    expect(result.success).toBe(false);
  });

  it('requires the Neon adapter in production', () => {
    const result = envSchema.safeParse({
      ...validEnvironment,
      NODE_ENV: 'production',
      VERCEL_ENV: 'preview',
      DATABASE_URL: 'postgresql://app:secret@pool.example.com/app',
      DATABASE_URL_UNPOOLED: 'postgresql://app:secret@direct.example.com/app',
      DB_DRIVER: 'pg',
    });

    expect(result.success).toBe(false);
  });

  it('accepts production with Neon and explicit pooled and unpooled URLs', () => {
    const result = envSchema.safeParse({
      ...validEnvironment,
      NODE_ENV: 'production',
      VERCEL_ENV: 'production',
      DB_DRIVER: 'neon',
      STORAGE_DRIVER: 'blob',
      BLOB_READ_WRITE_TOKEN: 'vercel-blob-test-token',
      DATABASE_URL: 'postgresql://app:secret@pool.example.com/app',
      DATABASE_URL_UNPOOLED: 'postgresql://app:secret@direct.example.com/app',
    });

    expect(result.success).toBe(true);
  });

  it('allows a local production build to use the PostgreSQL adapter', () => {
    const result = envSchema.safeParse({
      ...validEnvironment,
      NODE_ENV: 'production',
      DB_DRIVER: 'pg',
      DATABASE_URL: 'postgresql://e_resik:e_resik_password@localhost:5432/e_resik_teluk',
      DATABASE_URL_UNPOOLED: 'postgresql://e_resik:e_resik_password@localhost:5432/e_resik_teluk',
    });

    expect(result.success).toBe(true);
  });

  it('accepts Vercel Preview with Neon and Blob', () => {
    const result = envSchema.safeParse({
      ...validEnvironment,
      VERCEL_ENV: 'preview',
      DB_DRIVER: 'neon',
      STORAGE_DRIVER: 'blob',
      BLOB_READ_WRITE_TOKEN: 'vercel-blob-preview-token',
    });

    expect(result.success).toBe(true);
  });

  it('rejects Vercel Preview without a cron secret', () => {
    const result = envSchema.safeParse({
      ...validEnvironment,
      CRON_SECRET: '',
      VERCEL_ENV: 'preview',
      DB_DRIVER: 'neon',
      STORAGE_DRIVER: 'blob',
      BLOB_READ_WRITE_TOKEN: 'vercel-blob-preview-token',
    });

    expect(result.success).toBe(false);
  });

  it('rejects Vercel Preview without a Blob token', () => {
    const result = envSchema.safeParse({
      ...validEnvironment,
      VERCEL_ENV: 'preview',
      DB_DRIVER: 'neon',
      STORAGE_DRIVER: 'blob',
      BLOB_READ_WRITE_TOKEN: '',
    });

    expect(result.success).toBe(false);
  });

  it('allows local development without a cron secret or Blob token', () => {
    const result = envSchema.safeParse({
      ...validEnvironment,
      CRON_SECRET: '',
      BLOB_READ_WRITE_TOKEN: '',
    });

    expect(result.success).toBe(true);
  });

  it('uses the local database URL defaults outside production', () => {
    const result = envSchema.safeParse(validEnvironment);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.DATABASE_URL).toContain('localhost:5432');
      expect(result.data.DATABASE_URL_UNPOOLED).toContain('localhost:5432');
    }
  });

  it('normalizes blank optional integration variables to undefined', () => {
    const result = envSchema.safeParse({
      ...validEnvironment,
      BLOB_READ_WRITE_TOKEN: '',
      SENTRY_DSN: '',
      VERCEL_ENV: '',
      VERCEL_URL: '',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.BLOB_READ_WRITE_TOKEN).toBeUndefined();
      expect(result.data.SENTRY_DSN).toBeUndefined();
      expect(result.data.VERCEL_ENV).toBeUndefined();
      expect(result.data.VERCEL_URL).toBeUndefined();
    }
  });
});
