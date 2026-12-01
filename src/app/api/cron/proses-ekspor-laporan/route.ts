import { NextResponse } from 'next/server';

import { env } from '@/env';
import {
  cleanupExpiredReportExports,
  processQueuedReportExports,
} from '@/server/services/laporan-export';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request: Request) {
  const expected = env.CRON_SECRET;
  if (!expected || request.headers.get('authorization') !== `Bearer ${expected}`) {
    return NextResponse.json({ error: 'Tidak berwenang' }, { status: 401 });
  }

  const processed = await processQueuedReportExports(2);
  const cleaned = await cleanupExpiredReportExports();
  return NextResponse.json({ ...processed, expiredFilesRemoved: cleaned });
}
