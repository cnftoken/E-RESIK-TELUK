import { NextRequest, NextResponse } from 'next/server';

import { isSameOriginRequest } from '@/lib/origin';
import { createTarif } from '@/server/actions/tarif';

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Permintaan tidak valid' }, { status: 403 });
  }
  const result = await createTarif(await request.formData());

  if (!result || 'error' in result) {
    return NextResponse.redirect(
      new URL(
        `/tarif/tambah?error=${encodeURIComponent(result?.error ?? 'Gagal menyimpan tarif')}`,
        request.url
      ),
      303
    );
  }

  return NextResponse.redirect(new URL(`/tarif/${result.id}`, request.url), 303);
}
