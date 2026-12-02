import { NextRequest, NextResponse } from 'next/server';

import { isSameOriginRequest } from '@/lib/origin';
import { submitForApproval } from '@/server/actions/tarif';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Permintaan tidak valid' }, { status: 403 });
  }
  const { id } = await params;
  const result = await submitForApproval(id);

  if (!result || 'error' in result) {
    return NextResponse.redirect(
      new URL(
        `/tarif/${id}?error=${encodeURIComponent(result?.error ?? 'Gagal mengajukan tarif')}`,
        request.url
      ),
      303
    );
  }

  return NextResponse.redirect(new URL(`/tarif/${id}`, request.url), 303);
}
