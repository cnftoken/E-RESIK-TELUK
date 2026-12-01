import { Buffer } from 'node:buffer';

import { z } from 'zod';

const optionalStringSchema = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().optional()
);
const optionalUrlSchema = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().url().optional()
);
const optionalVercelEnvironmentSchema = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.enum(['development', 'preview', 'production']).optional()
);
const optionalSecretSchema = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().min(32).optional()
);

const encryptionKeySchema = z.string().refine((value) => {
  const decoded = Buffer.from(value, 'base64');
  return decoded.length === 32 && decoded.toString('base64') === value;
}, 'ENCRYPTION_KEY must be canonical base64 encoding of exactly 32 bytes');

export const envShape = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  NEXT_PUBLIC_APP_URL: z.string().url(),
  APP_TIMEZONE: z.literal('Asia/Jakarta').default('Asia/Jakarta'),

  DATABASE_URL: z.string().url().optional(),
  DATABASE_URL_UNPOOLED: z.string().url().optional(),
  DB_DRIVER: z.enum(['pg', 'neon']).default('pg'),

  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
  BETTER_AUTH_URL: z.string().url(),

  ENCRYPTION_KEY: encryptionKeySchema,

  STORAGE_DRIVER: z.enum(['local', 'blob']).default('local'),
  BLOB_READ_WRITE_TOKEN: optionalStringSchema,

  NOTIF_DRIVER: z.enum(['dry-run', 'provider']).default('dry-run'),
  EMAIL_PROVIDER: z.enum(['smtp', 'sendgrid', 'resend']).optional(),
  EMAIL_API_KEY: optionalStringSchema,
  EMAIL_FROM: optionalStringSchema,
  WA_PROVIDER: z.enum(['twilio', 'wablas', 'fonnte']).optional(),
  WA_API_KEY: optionalStringSchema,
  WA_FROM: optionalStringSchema,

  CRON_SECRET: optionalSecretSchema,
  SENTRY_DSN: optionalUrlSchema,

  VERCEL_ENV: optionalVercelEnvironmentSchema,
  VERCEL_URL: optionalStringSchema,

  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),
});

export const envSchema = envShape
  .superRefine((value, context) => {
    if (value.NODE_ENV === 'production') {
      for (const key of ['DATABASE_URL', 'DATABASE_URL_UNPOOLED'] as const) {
        if (!value[key]) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: `${key} is required in production and preview environments`,
          });
        }
      }
    }

    const isVercelDeploy = value.VERCEL_ENV === 'production' || value.VERCEL_ENV === 'preview';

    if (isVercelDeploy && value.DB_DRIVER !== 'neon') {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['DB_DRIVER'],
        message: 'DB_DRIVER must be neon in Vercel production and preview environments',
      });
    }

    if (isVercelDeploy && value.STORAGE_DRIVER !== 'blob') {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['STORAGE_DRIVER'],
        message: 'STORAGE_DRIVER must be blob in Vercel production and preview environments',
      });
    }

    if (value.STORAGE_DRIVER === 'blob' && !value.BLOB_READ_WRITE_TOKEN) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['BLOB_READ_WRITE_TOKEN'],
        message: 'BLOB_READ_WRITE_TOKEN is required when STORAGE_DRIVER=blob',
      });
    }

    if (isVercelDeploy && !value.CRON_SECRET) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CRON_SECRET'],
        message: 'CRON_SECRET is required in Vercel production and preview environments',
      });
    }

    if (value.NOTIF_DRIVER === 'provider' && !value.EMAIL_API_KEY) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['EMAIL_API_KEY'],
        message: 'EMAIL_API_KEY is required when NOTIF_DRIVER=provider',
      });
    }

    if (value.NOTIF_DRIVER === 'provider' && value.EMAIL_PROVIDER && !value.EMAIL_FROM) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['EMAIL_FROM'],
        message: 'EMAIL_FROM is required when using email provider',
      });
    }

    if (value.NOTIF_DRIVER === 'provider' && value.WA_PROVIDER && !value.WA_API_KEY) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['WA_API_KEY'],
        message: 'WA_API_KEY is required when using WhatsApp provider',
      });
    }

    if (value.NOTIF_DRIVER === 'provider' && value.WA_PROVIDER && !value.WA_FROM) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['WA_FROM'],
        message: 'WA_FROM is required when using WhatsApp provider',
      });
    }

    if (value.VERCEL_ENV === 'preview') {
      if (value.NOTIF_DRIVER !== 'dry-run') {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['NOTIF_DRIVER'],
          message: 'NOTIF_DRIVER must be dry-run in Vercel Preview',
        });
      }
      if (value.EMAIL_API_KEY || value.WA_API_KEY) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['EMAIL_API_KEY', 'WA_API_KEY'],
          message: 'Preview must not contain production notification provider credentials',
        });
      }
    }
  })
  .transform((value) => ({
    ...value,
    DATABASE_URL:
      value.DATABASE_URL ?? 'postgresql://e_resik:e_resik_password@localhost:5432/e_resik_teluk',
    DATABASE_URL_UNPOOLED:
      value.DATABASE_URL_UNPOOLED ??
      'postgresql://e_resik:e_resik_password@localhost:5432/e_resik_teluk',
  }));

export type Env = z.infer<typeof envSchema>;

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

// Lazy getter for env - only validates when first accessed.
const envProxy = new Proxy({} as Env, {
  get(_target, prop: string) {
    const parsedEnv = getEnv();
    return parsedEnv[prop as keyof Env];
  },
});

export const env = envProxy;

export function assertServerEnv(): Env {
  if (typeof window !== 'undefined') {
    throw new Error('Server environment was accessed from a client runtime');
  }

  return getEnv();
}
