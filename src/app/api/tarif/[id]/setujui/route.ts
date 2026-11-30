import { NextRequest, NextResponse } from 'next/server';

import { approveTarif } from '@/server/actions/tarif';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await approveTarif(id);

  if (!result || 'error' in result) {
    return NextResponse.json({ error: result?.error }, { status: 400 });
  }

  return NextResponse.redirect(new URL(`/tarif/${id}`, request.url));
}
