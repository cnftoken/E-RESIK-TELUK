import { NextRequest, NextResponse } from 'next/server';

import { addKasTransaksi } from '@/server/actions/kas';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const formData = await request.formData();
  const result = await addKasTransaksi(id, formData);

  if (!result || 'error' in result) {
    return NextResponse.json({ error: result?.error }, { status: 400 });
  }

  return NextResponse.redirect(new URL(`/kas/${id}`, request.url));
}
