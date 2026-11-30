import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';

export async function POST() {
  await auth.api.signOut({
    headers: new Headers(),
  });

  return NextResponse.json({ success: true });
}
