import { NextRequest, NextResponse } from 'next/server';

import { isSameOriginRequest } from '@/lib/origin';
import { createPembayaran } from '@/server/actions/pembayaran';

interface CreatePembayaranResult {
  success: boolean;
  pembayaranId: string;
  nomorPembayaran: string;
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Permintaan tidak valid' }, { status: 403 });
  }
  const formData = await request.formData();
  const result = (await createPembayaran(formData)) as
    CreatePembayaranResult | { error: string; duplicate?: boolean };

  if (!result || 'error' in result) {
    const status = result?.duplicate ? 409 : 400;
    return NextResponse.json({ error: result?.error }, { status });
  }

  return NextResponse.redirect(new URL(`/pembayaran/${result.pembayaranId}`, request.url));
}
