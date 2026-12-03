import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getServerSession } from '@/lib/auth-server';
import { isSameOriginRequest } from '@/lib/security/origin';
import { getReportAccessForUser } from '@/server/services/laporan-access';
import { processReportExportJob } from '@/server/services/laporan-export';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(_request)) {
    return NextResponse.json({ error: 'Origin permintaan tidak valid' }, { status: 403 });
  }
  const session = await getServerSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Tidak berhak memproses ekspor' }, { status: 403 });
  }
  const access = await getReportAccessForUser(session.user.id);
  if (!access.canRead) {
    return NextResponse.json({ error: 'Tidak berhak memproses ekspor' }, { status: 403 });
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'ID pekerjaan ekspor tidak valid' }, { status: 400 });
  }
  const job = await processReportExportJob(id, session.user.id);
  if (!job) {
    return NextResponse.json({ error: 'Pekerjaan ekspor tidak ditemukan' }, { status: 404 });
  }
  return NextResponse.json(
    {
      id: job.id,
      status: job.status,
      rowCount: 'rowCount' in job ? job.rowCount : undefined,
      expiresAt: 'expiresAt' in job ? job.expiresAt : undefined,
      error: job.status === 'failed' ? 'Ekspor gagal diproses. Buat permintaan baru.' : null,
    },
    { status: job.status === 'failed' ? 500 : 200 }
  );
}
