import { NextRequest, NextResponse } from 'next/server';

import { isSameOriginRequest } from '@/lib/origin';
import { rejectTarif } from '@/server/actions/tarif';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Permintaan tidak valid' }, { status: 403 });
  }
  const { id } = await params;
  const formData = await request.formData();
  const result = await rejectTarif(id, formData);

  if (!result || 'error' in result) {
    if (request.headers.get('accept')?.includes('application/json')) {
      return NextResponse.json({ error: result?.error }, { status: 400 });
    }
    return NextResponse.redirect(
      new URL(
        `/tarif/${id}?error=${encodeURIComponent(result?.error ?? 'Gagal menolak tarif')}`,
        request.url
      ),
      303
    );
  }

  if (request.headers.get('accept')?.includes('application/json')) {
    return NextResponse.json({ success: true });
  }
  return NextResponse.redirect(new URL(`/tarif/${id}`, request.url), 303);
}
