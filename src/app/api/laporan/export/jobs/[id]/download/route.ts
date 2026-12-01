import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getServerSession } from '@/lib/auth-server';
import { Permission, UserRole, hasPermission } from '@/lib/domain';
import { getStorage } from '@/lib/storage';
import { createAuditLog } from '@/server/services/audit';
import { getReportExportJob } from '@/server/services/laporan-export';
import { verifyReportExportDownloadToken } from '@/server/services/laporan-export-links';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getServerSession();
  if (!session?.user) {
    return NextResponse.json(
      { error: 'Silakan masuk untuk mengunduh laporan' },
      { status: 401 }
    );
  }
  if (!hasPermission(session.user.role as UserRole, Permission.LAPORAN_BACA)) {
    return NextResponse.json({ error: 'Tidak berhak mengunduh laporan' }, { status: 403 });
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'ID pekerjaan ekspor tidak valid' }, { status: 400 });
  }
  const token = new URL(request.url).searchParams.get('token') ?? '';
  if (!verifyReportExportDownloadToken(id, session.user.id, token)) {
    return NextResponse.json(
      { error: 'Tautan unduhan tidak valid atau kedaluwarsa' },
      { status: 403 }
    );
  }

  const job = await getReportExportJob(id, session.user.id);
  if (
    !job ||
    job.status !== 'completed' ||
    !job.storageKey ||
    !job.expiresAt ||
    job.expiresAt.getTime() <= Date.now()
  ) {
    return NextResponse.json(
      { error: 'Berkas laporan tidak tersedia atau sudah kedaluwarsa' },
      { status: 410 }
    );
  }

  const stream = await (await getStorage()).get(job.storageKey);
  if (!stream) {
    return NextResponse.json({ error: 'Berkas laporan tidak ditemukan' }, { status: 404 });
  }

  await createAuditLog({
    userId: session.user.id,
    aksi: 'laporan.export.download',
    entitas: 'laporan',
    entitasId: job.id,
    dataBaru: { format: job.format, rowCount: job.rowCount },
  });

  const filename = job.filename?.replace(/[^a-zA-Z0-9._-]/g, '') || 'laporan';
  return new NextResponse(stream, {
    headers: {
      'Content-Type': job.contentType ?? 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
