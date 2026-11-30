import { randomUUID } from 'node:crypto';

import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';

import { db } from '@/db';
import * as schema from '@/db/schema';
import { env } from '@/env';
import { UserRole } from '@/lib/domain';

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      user: schema.users,
      session: schema.sessions,
      account: schema.accounts,
      verification: schema.verifications,
    },
  }),
  advanced: {
    database: {
      generateId: () => randomUUID(),
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.NEXT_PUBLIC_APP_URL],
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: true,
        defaultValue: UserRole.WARGA,
        input: false,
      },
      nikEncrypted: {
        type: 'string',
        required: false,
        input: false,
      },
      nikIv: {
        type: 'string',
        required: false,
        input: false,
      },
      nikAuthTag: {
        type: 'string',
        required: false,
        input: false,
      },
      nikKeyVersion: {
        type: 'number',
        required: false,
        input: false,
      },
      phone: {
        type: 'string',
        required: false,
      },
      address: {
        type: 'string',
        required: false,
      },
      rt: {
        type: 'string',
        required: false,
      },
      rw: {
        type: 'string',
        required: false,
      },
      wilayahId: {
        type: 'string',
        required: false,
        input: false,
      },
      isActive: {
        type: 'boolean',
        required: true,
        defaultValue: true,
        input: false,
      },
    },
  },
});

export type Session = typeof auth.$Infer.Session;

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  nikEncrypted?: string | null;
  nikIv?: string | null;
  nikAuthTag?: string | null;
  nikKeyVersion?: number | null;
  phone?: string | null;
  address?: string | null;
  rt?: string | null;
  rw?: string | null;
  wilayahId?: string | null;
  isActive: boolean;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}
