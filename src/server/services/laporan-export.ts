import { and, eq, isNotNull, lt, lte, or, sql } from 'drizzle-orm';

import { db } from '@/db';
import { reportExportJob, users } from '@/db/schema';
import { getStorage } from '@/lib/storage';
import { withAudit } from '@/server/services/audit';
import { getReports, type ReportFilters } from '@/server/services/laporan';
import { buildReportAccess } from '@/server/services/laporan-access';
import { Permission, UserRole, hasPermission } from '@/lib/domain';
import {
  generateReportExport,
  type ReportExportFormat,
} from '@/server/services/laporan-export-format';

const EXPORT_TTL_MS = 24 * 60 * 60 * 1000;
const STALE_JOB_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 3;

export interface CreateReportExportInput {
  userId: string;
  format: ReportExportFormat;
  filters: ReportFilters;
  rowCount: number;
}

export async function createReportExportJob(input: CreateReportExportInput) {
  return db.transaction(async (tx) => {
    const [job] = await tx
      .insert(reportExportJob)
      .values({
        userId: input.userId,
        format: input.format,
        filters: input.filters,
        status: 'queued',
        rowCount: input.rowCount,
      })
      .returning({
        id: reportExportJob.id,
        status: reportExportJob.status,
        requestedAt: reportExportJob.requestedAt,
      });

    await withAudit(tx, {
      userId: input.userId,
      aksi: 'laporan.export.queued',
      entitas: 'laporan',
      entitasId: job.id,
      dataBaru: {
        format: input.format,
        periode: input.filters.periode,
        tanggalMulai: input.filters.tanggalMulai,
        tanggalSelesai: input.filters.tanggalSelesai,
      },
    });
    return job;
  });
}

export async function processReportExportJob(jobId: string, userId?: string) {
  const staleBefore = new Date(Date.now() - STALE_JOB_MS);
  const conditions = [
    eq(reportExportJob.id, jobId),
    or(
      eq(reportExportJob.status, 'queued'),
      and(eq(reportExportJob.status, 'processing'), lt(reportExportJob.startedAt, staleBefore))
    ),
  ];
  if (userId) conditions.push(eq(reportExportJob.userId, userId));

  const [job] = await db
    .update(reportExportJob)
    .set({
      status: 'processing',
      startedAt: new Date(),
      attempts: sql`${reportExportJob.attempts} + 1`,
      updatedAt: new Date(),
      error: null,
    })
    .where(and(...conditions))
    .returning();

  if (!job) {
    const [existing] = await db
      .select({
        id: reportExportJob.id,
        status: reportExportJob.status,
        expiresAt: reportExportJob.expiresAt,
      })
      .from(reportExportJob)
      .where(
        userId
          ? and(eq(reportExportJob.id, jobId), eq(reportExportJob.userId, userId))
          : eq(reportExportJob.id, jobId)
      )
      .limit(1);
    return existing ?? null;
  }

  if (job.attempts > MAX_ATTEMPTS) {
    return db.transaction(async (tx) => {
      const [failed] = await tx
        .update(reportExportJob)
        .set({
          status: 'failed',
          error: 'Batas percobaan pemrosesan terlampaui',
          updatedAt: new Date(),
        })
        .where(eq(reportExportJob.id, job.id))
        .returning({ id: reportExportJob.id, status: reportExportJob.status });
      await withAudit(tx, {
        userId: job.userId,
        aksi: 'laporan.export.failed',
        entitas: 'laporan',
        entitasId: job.id,
        dataBaru: { format: job.format, error: 'max_attempts_exceeded' },
      });
      return failed;
    });
  }

  let storageLocation: string | null = null;
  try {
    const [owner] = await db
      .select({ role: users.role, wilayahId: users.wilayahId })
      .from(users)
      .where(eq(users.id, job.userId))
      .limit(1);
    if (
      !owner ||
      !hasPermission(owner.role as UserRole, Permission.LAPORAN_BACA)
    ) {
      throw new Error('Pemilik ekspor tidak lagi memiliki akses laporan');
    }
    const reports = await getReports(job.filters, buildReportAccess(owner));
    const generated = generateReportExport(reports, job.format as ReportExportFormat);
    const rowCount =
      reports.revenue.length +
      reports.arrears.length +
      reports.payments.length +
      reports.monthlyPayments.length +
      reports.customers.length +
      reports.deposits.length +
      reports.collections.length +
      reports.operations.length +
      reports.education.length;
    const filename = `laporan-${job.filters.periode}.${generated.extension}`;
    const storageKey = `report-exports/${job.id}/${filename}`;
    const storage = await getStorage();
    storageLocation = await storage.put(storageKey, generated.bytes, generated.contentType);
    const completedAt = new Date();
    const expiresAt = new Date(completedAt.getTime() + EXPORT_TTL_MS);

    return await db.transaction(async (tx) => {
      const [completed] = await tx
        .update(reportExportJob)
        .set({
          status: 'completed',
          storageKey: storageLocation,
          filename,
          contentType: generated.contentType,
          rowCount,
          completedAt,
          expiresAt,
          updatedAt: completedAt,
          error: null,
        })
        .where(eq(reportExportJob.id, job.id))
        .returning({
          id: reportExportJob.id,
          status: reportExportJob.status,
          rowCount: reportExportJob.rowCount,
          expiresAt: reportExportJob.expiresAt,
        });

      await withAudit(tx, {
        userId: job.userId,
        aksi: 'laporan.export.completed',
        entitas: 'laporan',
        entitasId: job.id,
        dataBaru: { format: job.format, rowCount, expiresAt: expiresAt.toISOString() },
      });
      return completed;
    });
  } catch (error) {
    const now = new Date();
    const message = error instanceof Error ? error.message.slice(0, 500) : 'Gagal memproses ekspor';
    return db.transaction(async (tx) => {
      const [failed] = await tx
        .update(reportExportJob)
        .set({
          status: 'failed',
          storageKey: storageLocation,
          expiresAt: storageLocation ? new Date(now.getTime() + EXPORT_TTL_MS) : null,
          error: message,
          updatedAt: now,
        })
        .where(eq(reportExportJob.id, job.id))
        .returning({
          id: reportExportJob.id,
          status: reportExportJob.status,
          error: reportExportJob.error,
        });

      await withAudit(tx, {
        userId: job.userId,
        aksi: 'laporan.export.failed',
        entitas: 'laporan',
        entitasId: job.id,
        dataBaru: { format: job.format, error: 'processing_failed' },
      });
      return failed;
    });
  }
}

export async function processQueuedReportExports(limit = 3) {
  const pending = await db
    .select({ id: reportExportJob.id })
    .from(reportExportJob)
    .where(
      or(
        eq(reportExportJob.status, 'queued'),
        and(
          eq(reportExportJob.status, 'processing'),
          lt(reportExportJob.startedAt, new Date(Date.now() - STALE_JOB_MS))
        )
      )
    )
    .orderBy(reportExportJob.requestedAt)
    .limit(limit);

  const results = [];
  for (const job of pending) {
    const result = await processReportExportJob(job.id);
    if (result) results.push(result);
  }
  return { processed: results.length, results };
}

export async function getReportExportJob(jobId: string, userId: string) {
  const [job] = await db
    .select()
    .from(reportExportJob)
    .where(and(eq(reportExportJob.id, jobId), eq(reportExportJob.userId, userId)))
    .limit(1);
  return job ?? null;
}

export async function listReportExportJobs(userId: string, limit = 10) {
  return db
    .select({
      id: reportExportJob.id,
      format: reportExportJob.format,
      status: reportExportJob.status,
      rowCount: reportExportJob.rowCount,
      requestedAt: reportExportJob.requestedAt,
      expiresAt: reportExportJob.expiresAt,
      filename: reportExportJob.filename,
    })
    .from(reportExportJob)
    .where(eq(reportExportJob.userId, userId))
    .orderBy(sql`${reportExportJob.requestedAt} DESC`)
    .limit(limit);
}

export async function cleanupExpiredReportExports() {
  const now = new Date();
  const expired = await db
    .select({ id: reportExportJob.id, storageKey: reportExportJob.storageKey })
    .from(reportExportJob)
    .where(and(lte(reportExportJob.expiresAt, now), isNotNull(reportExportJob.storageKey)))
    .limit(100);

  if (expired.length === 0) return 0;

  const storage = await getStorage();
  let removed = 0;
  for (const job of expired) {
    if (job.storageKey) await storage.delete(job.storageKey);
    await db
      .update(reportExportJob)
      .set({
        status: 'expired',
        storageKey: null,
        updatedAt: now,
      })
      .where(eq(reportExportJob.id, job.id));
    removed++;
  }
  return removed;
}
