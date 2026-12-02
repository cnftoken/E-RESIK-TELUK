import { randomUUID } from 'node:crypto';

import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin } from 'better-auth/plugins';
import { createAccessControl } from 'better-auth/plugins/access';

import type { Db } from '@/db';
import * as schema from '@/db/schema';
import { env } from '@/env';
import { UserRole } from '@/lib/domain';

const adminAccess = createAccessControl({ user: ['set-password'] } as const);
const managerRole = adminAccess.newRole({ user: ['set-password'] });
const restrictedRole = adminAccess.newRole({ user: [] });

export function createAuth(database: Db) {
  return betterAuth({
    database: drizzleAdapter(database, {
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
          defaultValue: false,
          input: false,
        },
      },
    },
    plugins: [
      admin({
        ac: adminAccess,
        defaultRole: UserRole.WARGA,
        roles: {
          [UserRole.PELINDUNG]: restrictedRole,
          [UserRole.KETUA]: managerRole,
          [UserRole.SEKRETARIS]: managerRole,
          [UserRole.BENDAHARA]: restrictedRole,
          [UserRole.SEKSI_IURAN]: restrictedRole,
          [UserRole.SEKSI_OPERASIONAL]: restrictedRole,
          [UserRole.SEKSI_PENYULUHAN]: restrictedRole,
          [UserRole.WARGA]: restrictedRole,
        },
      }),
    ],
  });
}
