import { toNextJsHandler } from 'better-auth/next-js';
import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';

const handlers = toNextJsHandler(auth);

export const GET = handlers.GET;

export async function POST(request: Request) {
  if (/\/sign-up(?:\/|$)/.test(new URL(request.url).pathname)) {
    return NextResponse.json(
      { message: 'Pendaftaran publik dinonaktifkan. Gunakan setup awal atau undangan.' },
      { status: 403 }
    );
  }

  return handlers.POST(request);
}
