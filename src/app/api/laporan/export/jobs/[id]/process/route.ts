import { NextResponse } from 'next/server';

import { getServerSession } from '@/lib/auth-server';
import { Permission, UserRole, hasPermission } from '@/lib/domain';
import { processReportExportJob } from '@/server/services/laporan-export';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session?.user || !hasPermission(session.user.role as UserRole, Permission.LAPORAN_BACA)) {
    return NextResponse.json({ error: 'Tidak berhak memproses ekspor' }, { status: 403 });
  }

  const { id } = await context.params;
  const job = await processReportExportJob(id, session.user.id);
  if (!job) return NextResponse.json({ error: 'Pekerjaan ekspor tidak ditemukan' }, { status: 404 });
  return NextResponse.json(job, { status: job.status === 'failed' ? 500 : 200 });
}
