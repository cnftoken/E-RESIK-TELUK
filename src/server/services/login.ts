import { eq, sql } from 'drizzle-orm';

import { db } from '@/db';
import { loginAttempt, users } from '@/db/schema';
import { RATE_LIMIT } from '@/lib/config';

const LOCKOUT = RATE_LIMIT.login;
const WINDOW_MS = LOCKOUT.windowMs;
const MAX_FAILURES = LOCKOUT.max;

export interface LoginCheckResult {
  allowed: boolean;
  reason?: 'locked' | 'inactive';
  retryAfterMs?: number;
}

export async function assertLoginAllowed(email: string): Promise<LoginCheckResult> {
  const now = new Date();
  const [attempt] = await db
    .select()
    .from(loginAttempt)
    .where(eq(loginAttempt.email, email))
    .limit(1);

  if (attempt?.terkunciSampai && attempt.terkunciSampai.getTime() > now.getTime()) {
    return {
      allowed: false,
      reason: 'locked',
      retryAfterMs: attempt.terkunciSampai.getTime() - now.getTime(),
    };
  }

  const [user] = await db
    .select({ isActive: users.isActive })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (user && !user.isActive) {
    return { allowed: false, reason: 'inactive' };
  }

  return { allowed: true };
}

export async function recordLoginFailure(email: string): Promise<void> {
  const now = new Date();
  const resetBefore = new Date(now.getTime() - WINDOW_MS);
  const lockUntil = new Date(now.getTime() + WINDOW_MS);

  await db
    .insert(loginAttempt)
    .values({ email, gagal: 1, jendelaMulai: now, terkunciSampai: null, updatedAt: now })
    .onConflictDoUpdate({
      target: loginAttempt.email,
      set: {
        gagal: sql`CASE
          WHEN ${loginAttempt.jendelaMulai} <= ${resetBefore} THEN 1
          ELSE ${loginAttempt.gagal} + 1
        END`,
        jendelaMulai: sql`CASE
          WHEN ${loginAttempt.jendelaMulai} <= ${resetBefore} THEN ${now}
          ELSE ${loginAttempt.jendelaMulai}
        END`,
        terkunciSampai: sql`CASE
          WHEN ${loginAttempt.jendelaMulai} <= ${resetBefore} THEN NULL
          WHEN ${loginAttempt.gagal} + 1 >= ${MAX_FAILURES} THEN ${lockUntil}
          ELSE ${loginAttempt.terkunciSampai}
        END`,
        updatedAt: now,
      },
    });
}

export async function recordLoginSuccess(email: string): Promise<void> {
  await db.delete(loginAttempt).where(eq(loginAttempt.email, email));
}
