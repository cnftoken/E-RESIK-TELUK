import { eq } from 'drizzle-orm';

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

function windowExpired(jendelaMulai: Date, now: Date): boolean {
  return now.getTime() - jendelaMulai.getTime() > WINDOW_MS;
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
  const [attempt] = await db
    .select()
    .from(loginAttempt)
    .where(eq(loginAttempt.email, email))
    .limit(1);

  if (!attempt || windowExpired(attempt.jendelaMulai, now)) {
    await db
      .insert(loginAttempt)
      .values({ email, gagal: 1, jendelaMulai: now })
      .onConflictDoUpdate({
        target: loginAttempt.email,
        set: { gagal: 1, jendelaMulai: now, terkunciSampai: null, updatedAt: now },
      });
    return;
  }

  const gagal = attempt.gagal + 1;
  const terkunciSampai =
    gagal >= MAX_FAILURES ? new Date(now.getTime() + WINDOW_MS) : attempt.terkunciSampai;

  await db
    .update(loginAttempt)
    .set({ gagal, terkunciSampai, updatedAt: now })
    .where(eq(loginAttempt.email, email));
}

export async function recordLoginSuccess(email: string): Promise<void> {
  await db.delete(loginAttempt).where(eq(loginAttempt.email, email));
}
