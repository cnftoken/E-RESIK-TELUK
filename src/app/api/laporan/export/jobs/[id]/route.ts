import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getServerSession } from '@/lib/auth-server';
import { getReportAccessForUser } from '@/server/services/laporan-access';
import { cleanupExpiredReportExports, getReportExportJob } from '@/server/services/laporan-export';
import { createReportExportDownloadToken } from '@/server/services/laporan-export-links';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getServerSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Tidak berhak mengakses ekspor' }, { status: 403 });
  }
  const access = await getReportAccessForUser(session.user.id);
  if (!access.canRead) {
    return NextResponse.json({ error: 'Tidak berhak mengakses ekspor' }, { status: 403 });
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'ID pekerjaan ekspor tidak valid' }, { status: 400 });
  }
  const job = await getReportExportJob(id, session.user.id);
  if (!job) {
    return NextResponse.json({ error: 'Pekerjaan ekspor tidak ditemukan' }, { status: 404 });
  }

  if (job.status === 'completed' && job.expiresAt && job.expiresAt.getTime() <= Date.now()) {
    await cleanupExpiredReportExports();
    return NextResponse.json({
      id: job.id,
      status: 'expired',
      format: job.format,
      rowCount: job.rowCount,
      requestedAt: job.requestedAt,
      completedAt: job.completedAt,
      expiresAt: job.expiresAt,
      error: 'Tautan unduhan ekspor sudah kedaluwarsa.',
      downloadUrl: null,
    });
  }

  let downloadUrl: string | null = null;
  if (
    job.status === 'completed' &&
    job.storageKey &&
    job.expiresAt &&
    job.expiresAt.getTime() > Date.now()
  ) {
    const token = createReportExportDownloadToken(job.id, session.user.id, job.expiresAt);
    downloadUrl = `/api/laporan/export/jobs/${job.id}/download?token=${encodeURIComponent(token)}`;
  }

  return NextResponse.json({
    id: job.id,
    status: job.status,
    format: job.format,
    filename: job.filename,
    rowCount: job.rowCount,
    requestedAt: job.requestedAt,
    completedAt: job.completedAt,
    expiresAt: job.expiresAt,
    error: job.status === 'failed' ? 'Ekspor gagal diproses. Buat permintaan ekspor baru.' : null,
    downloadUrl,
  });
}
