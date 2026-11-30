import { NextRequest, NextResponse } from 'next/server';

import { createTunggakan } from '@/server/actions/tunggakan';

interface CreateTunggakanResult {
  success: boolean;
  tunggakanId: string;
  nomorTunggakan: string;
}

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const result = (await createTunggakan(formData)) as CreateTunggakanResult | { error: string };

  if (!result || 'error' in result) {
    return NextResponse.json({ error: result?.error }, { status: 400 });
  }

  return NextResponse.redirect(new URL(`/tunggakan/${result.tunggakanId}`, request.url));
}
