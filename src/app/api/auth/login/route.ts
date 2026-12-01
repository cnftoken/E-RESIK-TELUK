import { NextResponse } from 'next/server';
import { z } from 'zod';

import { auth } from '@/lib/auth';
import {
  assertLoginAllowed,
  recordLoginFailure,
  recordLoginSuccess,
} from '@/server/services/login';

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(128),
});

function invalidCredentials(): Response {
  return NextResponse.json(
    { message: 'Email atau kata sandi salah' },
    { status: 401, headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: 'Permintaan tidak valid' }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: 'Email atau kata sandi salah' }, { status: 400 });
  }

  const { email, password } = parsed.data;

  try {
    const access = await assertLoginAllowed(email);
    if (!access.allowed) return invalidCredentials();

    const response = await auth.api.signInEmail({
      body: { email, password, rememberMe: true },
      headers: request.headers,
      asResponse: true,
    });

    if (!response.ok) {
      await recordLoginFailure(email);
      return response;
    }

    await recordLoginSuccess(email);
    return response;
  } catch {
    await recordLoginFailure(email).catch(() => undefined);
    return invalidCredentials();
  }
}
