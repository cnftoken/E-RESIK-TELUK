import { NextResponse } from 'next/server';

import { getServerSession } from '@/lib/auth-server';
import { Permission, UserRole, hasPermission } from '@/lib/domain';
import { cleanupExpiredReportExports, listReportExportJobs } from '@/server/services/laporan-export';
import { createReportExportDownloadToken } from '@/server/services/laporan-export-links';

export async function GET() {
  const session = await getServerSession();
  if (!session?.user || !hasPermission(session.user.role as UserRole, Permission.LAPORAN_BACA)) {
    return NextResponse.json({ error: 'Tidak berhak mengakses daftar ekspor' }, { status: 403 });
  }

  await cleanupExpiredReportExports();
  const jobs = await listReportExportJobs(session.user.id);
  return NextResponse.json({
    jobs: jobs.map((job) => {
      const expired =
        job.status === 'completed' &&
        job.expiresAt !== null &&
        job.expiresAt.getTime() <= Date.now();
      const canDownload =
        job.status === 'completed' && job.expiresAt !== null && !expired;
      const token =
        canDownload && job.expiresAt
          ? createReportExportDownloadToken(job.id, session.user.id, job.expiresAt)
          : null;
      return {
        ...job,
        status: expired ? 'expired' : job.status,
        downloadUrl: token
          ? `/api/laporan/export/jobs/${job.id}/download?token=${encodeURIComponent(token)}`
          : null,
      };
    }),
  });
}
