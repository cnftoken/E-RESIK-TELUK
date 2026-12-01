import { NextResponse } from 'next/server';

import { env } from '@/env';
import { markTunggakan } from '@/server/services/cron';

export const maxDuration = 60;

export async function GET(request: Request) {
  const expected = env.CRON_SECRET;
  const header = request.headers.get('authorization');
  if (!expected || header !== `Bearer ${expected}`) {
    return NextResponse.json({ error: 'Tidak berwenang' }, { status: 401 });
  }

  const result = await markTunggakan();
  return NextResponse.json(result);
}
