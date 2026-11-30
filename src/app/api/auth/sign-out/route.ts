import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { isSameOriginRequest } from '@/lib/origin';

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Permintaan tidak valid' }, { status: 403 });
  }
  const headers = new Headers(request.headers);
  const cookieHeader = headers.get('cookie');
  if (cookieHeader) {
    headers.set('cookie', cookieHeader);
  }

  const result = await auth.api.signOut({ headers });

  if (!result) {
    return NextResponse.json({ error: 'Gagal keluar' }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
