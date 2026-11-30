import { NextRequest, NextResponse } from 'next/server';

import { isSameOriginRequest } from '@/lib/origin';
import { createBukuKas } from '@/server/actions/kas';

interface CreateBukuKasResult {
  success: boolean;
  bukuKasId: string;
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Permintaan tidak valid' }, { status: 403 });
  }
  const formData = await request.formData();
  const result = (await createBukuKas(formData)) as CreateBukuKasResult | { error: string };

  if (!result || 'error' in result) {
    return NextResponse.json({ error: result?.error }, { status: 400 });
  }

  return NextResponse.redirect(new URL(`/kas/${result.bukuKasId}`, request.url));
}
