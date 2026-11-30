import { NextRequest, NextResponse } from 'next/server';

import { generateTagihan } from '@/server/actions/tagihan';

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const result = await generateTagihan(formData);

  if (!result || 'error' in result) {
    return NextResponse.json({ error: result?.error }, { status: 400 });
  }

  return NextResponse.redirect(new URL('/tagihan', request.url));
}
