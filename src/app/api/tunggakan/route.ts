import { NextRequest, NextResponse } from 'next/server';

import { isSameOriginRequest } from '@/lib/origin';
import { createTunggakan } from '@/server/actions/tunggakan';

interface CreateTunggakanResult {
  success: boolean;
  tunggakanId: string;
  nomorTunggakan: string;
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Permintaan tidak valid' }, { status: 403 });
  }
  const formData = await request.formData();
  const result = (await createTunggakan(formData)) as CreateTunggakanResult | { error: string };

  if (!result || 'error' in result) {
    return NextResponse.json({ error: result?.error }, { status: 400 });
  }

  return NextResponse.redirect(new URL(`/tunggakan/${result.tunggakanId}`, request.url));
}
