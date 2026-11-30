import { NextRequest, NextResponse } from 'next/server';

import { isSameOriginRequest } from '@/lib/origin';
import { cancelTunggakan } from '@/server/actions/tunggakan';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Permintaan tidak valid' }, { status: 403 });
  }
  const { id } = await params;
  const formData = await request.formData();
  const result = await cancelTunggakan(id, formData);

  if (!result || 'error' in result) {
    return NextResponse.json({ error: result?.error }, { status: 400 });
  }

  return NextResponse.redirect(new URL(`/tunggakan/${id}`, request.url));
}
