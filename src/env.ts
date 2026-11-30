import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_URL: z.string().url().default('http://localhost:3000'),
  APP_TIMEZONE: z.literal('Asia/Jakarta').default('Asia/Jakarta'),

  DATABASE_URL: z
    .string()
    .url()
    .default('postgresql://e_resik:e_resik_password@localhost:5432/e_resik_teluk'),
  DATABASE_URL_UNPOOLED: z
    .string()
    .url()
    .default('postgresql://e_resik:e_resik_password@localhost:5432/e_resik_teluk'),
  DB_DRIVER: z.enum(['pg', 'neon']).default('pg'),

  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
  BETTER_AUTH_URL: z.string().url().default('http://localhost:3000'),

  ENCRYPTION_KEY: z
    .string()
    .length(44, 'ENCRYPTION_KEY must be 32 bytes base64 encoded (44 chars)'),

  STORAGE_DRIVER: z.enum(['local', 'blob']).default('local'),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),

  NOTIF_DRIVER: z.enum(['dry-run', 'provider']).default('dry-run'),
  EMAIL_API_KEY: z.string().optional(),
  WA_API_KEY: z.string().optional(),

  CRON_SECRET: z.string().min(32, 'CRON_SECRET must be at least 32 characters'),

  VERCEL_ENV: z.enum(['development', 'preview', 'production']).optional(),
  VERCEL_URL: z.string().optional(),

  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),
});

type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (cachedEnv) return cachedEnv;

  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    const messages = Object.entries(errors)
      .map(([key, value]) => `${key}: ${value?.join(', ')}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${messages}`);
  }

  cachedEnv = result.data;
  return cachedEnv;
}

// Lazy getter for env - only validates when first accessed
const envProxy = new Proxy({} as Env, {
  get(_target, prop: string) {
    const env = getEnv();
    return env[prop as keyof Env];
  },
});

export const env = envProxy;

export function assertServerEnv() {
  const e = getEnv();
  if (typeof window !== 'undefined') {
    const secretKeys = [
      'DATABASE_URL',
      'DATABASE_URL_UNPOOLED',
      'BETTER_AUTH_SECRET',
      'ENCRYPTION_KEY',
      'CRON_SECRET',
      'BLOB_READ_WRITE_TOKEN',
      'EMAIL_API_KEY',
      'WA_API_KEY',
    ];
    for (const key of secretKeys) {
      if (key in process.env) {
        throw new Error(`Secret ${key} accessed from client-side code`);
      }
    }
  }
  return e;
}
