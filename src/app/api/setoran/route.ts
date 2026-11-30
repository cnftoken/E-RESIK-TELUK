import { NextRequest, NextResponse } from 'next/server';

import { isSameOriginRequest } from '@/lib/origin';
import { createSetoran } from '@/server/actions/setoran';

interface CreateSetoranResult {
  success: boolean;
  setoranId: string;
  nomorSetoran: string;
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Permintaan tidak valid' }, { status: 403 });
  }
  const formData = await request.formData();
  const result = (await createSetoran(formData)) as CreateSetoranResult | { error: string };

  if (!result || 'error' in result) {
    return NextResponse.json({ error: result?.error }, { status: 400 });
  }

  return NextResponse.redirect(new URL(`/setoran/${result.setoranId}`, request.url));
}
