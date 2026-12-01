import { and, eq, isNotNull, lt, lte, or, sql } from 'drizzle-orm';

import { db } from '@/db';
import { reportExportJob } from '@/db/schema';
import { getStorage } from '@/lib/storage';
import { createAuditLog } from '@/server/services/audit';
import { generateReportExport, type ReportExportFormat } from '@/server/services/laporan-export-format';
import { getReports, type ReportFilters } from '@/server/services/laporan';

const EXPORT_TTL_MS = 24 * 60 * 60 * 1000;

export interface CreateReportExportInput {
  userId: string;
  format: ReportExportFormat;
  filters: ReportFilters;
}

export async function createReportExportJob(input: CreateReportExportInput) {
  const [job] = await db
    .insert(reportExportJob)
    .values({
      userId: input.userId,
      format: input.format,
      filters: input.filters,
      status: 'queued',
    })
    .returning({
      id: reportExportJob.id,
      status: reportExportJob.status,
      requestedAt: reportExportJob.requestedAt,
    });

  await createAuditLog({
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
}

export async function processReportExportJob(jobId: string, userId?: string) {
  const staleBefore = new Date(Date.now() - 10 * 60 * 1000);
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
      .where(userId ? and(eq(reportExportJob.id, jobId), eq(reportExportJob.userId, userId)) : eq(reportExportJob.id, jobId))
      .limit(1);
    return existing ?? null;
  }

  if (job.attempts > 3) {
    const [failed] = await db
      .update(reportExportJob)
      .set({ status: 'failed', error: 'Batas percobaan pemrosesan terlampaui', updatedAt: new Date() })
      .where(eq(reportExportJob.id, job.id))
      .returning({ id: reportExportJob.id, status: reportExportJob.status });
    return failed;
  }

  try {
    const reports = await getReports(job.filters);
    const generated = generateReportExport(reports, job.format as ReportExportFormat);
    const rowCount = reports.revenue.length +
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
    const location = await storage.put(storageKey, generated.bytes, generated.contentType);
    const completedAt = new Date();
    const expiresAt = new Date(completedAt.getTime() + EXPORT_TTL_MS);

    const [completed] = await db
      .update(reportExportJob)
      .set({
        status: 'completed',
        storageKey: location,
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

    await createAuditLog({
      userId: job.userId,
      aksi: 'laporan.export.completed',
      entitas: 'laporan',
      entitasId: job.id,
      dataBaru: { format: job.format, rowCount, expiresAt: expiresAt.toISOString() },
    });

    return completed;
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 500) : 'Gagal memproses ekspor';
    const [failed] = await db
      .update(reportExportJob)
      .set({
        status: 'failed',
        error: message,
        updatedAt: new Date(),
      })
      .where(eq(reportExportJob.id, job.id))
      .returning({
        id: reportExportJob.id,
        status: reportExportJob.status,
        error: reportExportJob.error,
      });

    await createAuditLog({
      userId: job.userId,
      aksi: 'laporan.export.failed',
      entitas: 'laporan',
      entitasId: job.id,
      dataBaru: { format: job.format, error: 'processing_failed' },
    });
    return failed;
  }
}

export async function processQueuedReportExports(limit = 3) {
  const pending = await db
    .select({ id: reportExportJob.id, userId: reportExportJob.userId })
    .from(reportExportJob)
    .where(
      or(
        eq(reportExportJob.status, 'queued'),
        and(
          eq(reportExportJob.status, 'processing'),
          lt(reportExportJob.startedAt, new Date(Date.now() - 10 * 60 * 1000))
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

export async function cleanupExpiredReportExports() {
  const now = new Date();
  const expired = await db
    .select({ id: reportExportJob.id, storageKey: reportExportJob.storageKey })
    .from(reportExportJob)
    .where(and(lte(reportExportJob.expiresAt, now), isNotNull(reportExportJob.storageKey)))
    .limit(100);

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
