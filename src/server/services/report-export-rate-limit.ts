import { eq, sql } from 'drizzle-orm';

import { db } from '@/db';
import { reportExportRateLimit } from '@/db/schema';
import { RATE_LIMIT } from '@/lib/config';

const EXPORT_LIMIT = RATE_LIMIT.export;

export interface ReportExportRateLimitResult {
  allowed: boolean;
  retryAfterMs: number;
}

export async function consumeReportExportRateLimit(
  userId: string
): Promise<ReportExportRateLimitResult> {
  const now = new Date();
  const cutoff = new Date(now.getTime() - EXPORT_LIMIT.windowMs);
  const [accepted] = await db
    .insert(reportExportRateLimit)
    .values({
      userId,
      windowStartedAt: now,
      requestCount: 1,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: reportExportRateLimit.userId,
      set: {
        windowStartedAt: sql`CASE
          WHEN ${reportExportRateLimit.windowStartedAt} <= ${cutoff} THEN ${now}
          ELSE ${reportExportRateLimit.windowStartedAt}
        END`,
        requestCount: sql`CASE
          WHEN ${reportExportRateLimit.windowStartedAt} <= ${cutoff} THEN 1
          ELSE ${reportExportRateLimit.requestCount} + 1
        END`,
        updatedAt: now,
      },
      where: sql`${reportExportRateLimit.windowStartedAt} <= ${cutoff}
        OR ${reportExportRateLimit.requestCount} < ${EXPORT_LIMIT.max}`,
    })
    .returning({ userId: reportExportRateLimit.userId });

  if (accepted) return { allowed: true, retryAfterMs: 0 };

  const [current] = await db
    .select({ windowStartedAt: reportExportRateLimit.windowStartedAt })
    .from(reportExportRateLimit)
    .where(eq(reportExportRateLimit.userId, userId))
    .limit(1);

  const retryAfterMs = current
    ? Math.max(
        1,
        current.windowStartedAt.getTime() + EXPORT_LIMIT.windowMs - Date.now()
      )
    : EXPORT_LIMIT.windowMs;

  return { allowed: false, retryAfterMs };
}
