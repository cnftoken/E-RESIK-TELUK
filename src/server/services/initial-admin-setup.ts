import 'server-only';

import { randomUUID } from 'node:crypto';

import { hashPassword } from 'better-auth/crypto';
import { sql } from 'drizzle-orm';

import { db } from '@/db';
import { accounts, users } from '@/db/schema';
import { UserRole } from '@/lib/domain';

export async function isInitialAdminSetupAvailable(): Promise<boolean> {
  const [user] = await db.select({ id: users.id }).from(users).limit(1);
  return !user;
}

export async function createInitialAdmin(input: {
  email: string;
  name: string;
  password: string;
}): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended('e-resik-first-admin-setup', 0))`
    );

    const [existingUser] = await tx.select({ id: users.id }).from(users).limit(1);
    if (existingUser) return false;

    const now = new Date();
    const userId = randomUUID();
    const passwordHash = await hashPassword(input.password);

    await tx.insert(users).values({
      id: userId,
      email: input.email,
      name: input.name,
      role: UserRole.KETUA,
      isActive: true,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(accounts).values({
      id: randomUUID(),
      userId,
      accountId: userId,
      providerId: 'credential',
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    });

    return true;
  });
}
