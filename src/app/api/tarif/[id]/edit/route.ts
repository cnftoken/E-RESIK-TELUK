import { NextRequest, NextResponse } from 'next/server';

import { isSameOriginRequest } from '@/lib/origin';
import { updateTarif } from '@/server/actions/tarif';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Permintaan tidak valid' }, { status: 403 });
  }
  const { id } = await params;
  const formData = await request.formData();
  const result = await updateTarif(id, formData);

  if (!result || 'error' in result) {
    return NextResponse.redirect(
      new URL(
        `/tarif/${id}/edit?error=${encodeURIComponent(result?.error ?? 'Gagal memperbarui tarif')}`,
        request.url
      ),
      303
    );
  }

  return NextResponse.redirect(new URL(`/tarif/${id}`, request.url), 303);
}
