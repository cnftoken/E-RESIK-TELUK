import { NextResponse } from 'next/server';

import { env } from '@/env';
import { periodeWib } from '@/lib/wib';
import { generateTagihanForPeriod } from '@/server/services/tagihan';

export const maxDuration = 60;

export async function GET(request: Request) {
  const expected = env.CRON_SECRET;
  const header = request.headers.get('authorization');
  if (!expected || header !== `Bearer ${expected}`) {
    return NextResponse.json({ error: 'Tidak berwenang' }, { status: 401 });
  }

  const periode = periodeWib(new Date());
  const [year, month] = periode.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  const jatuhTempo = `${periode}-${String(lastDay).padStart(2, '0')}`;

  const result = await generateTagihanForPeriod({
    periode,
    jatuhTempo,
    actorId: '00000000-0000-0000-0000-000000000000',
  });

  return NextResponse.json({ periode, ...result });
}
