import { NextRequest, NextResponse } from 'next/server';

import { cancelTunggakan } from '@/server/actions/tunggakan';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const formData = await request.formData();
  const result = await cancelTunggakan(id, formData);

  if (!result || 'error' in result) {
    return NextResponse.json({ error: result?.error }, { status: 400 });
  }

  return NextResponse.redirect(new URL(`/tunggakan/${id}`, request.url));
}
