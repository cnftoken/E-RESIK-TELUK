import { NextRequest, NextResponse } from 'next/server';

import { env } from '@/env';

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const token = authHeader.slice(7);
  if (token !== env.CRON_SECRET) {
    return NextResponse.json({ error: 'Invalid cron secret' }, { status: 401 });
  }

  try {
    console.log('[CRON] Generate tagihan started');

    return NextResponse.json({
      success: true,
      message: 'Tagihan generation triggered',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[CRON] Generate tagihan failed:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
