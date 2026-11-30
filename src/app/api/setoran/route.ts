import { NextRequest, NextResponse } from 'next/server';

import { createSetoran } from '@/server/actions/setoran';

interface CreateSetoranResult {
  success: boolean;
  setoranId: string;
  nomorSetoran: string;
}

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const result = (await createSetoran(formData)) as CreateSetoranResult | { error: string };

  if (!result || 'error' in result) {
    return NextResponse.json({ error: result?.error }, { status: 400 });
  }

  return NextResponse.redirect(new URL(`/setoran/${result.setoranId}`, request.url));
}
