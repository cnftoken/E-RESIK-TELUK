import { NextRequest, NextResponse } from 'next/server';

import { verifySetoran } from '@/server/actions/setoran';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const formData = await request.formData();
  const result = await verifySetoran(id, formData);

  if (!result || 'error' in result) {
    return NextResponse.json({ error: result?.error }, { status: 400 });
  }

  return NextResponse.redirect(new URL(`/setoran/${id}`, request.url));
}
