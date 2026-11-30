import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';

import type { NextRequest } from 'next/server';

const publicPaths = [
  '/',
  '/login',
  '/register',
  '/api/auth',
  '/_next',
  '/favicon.ico',
  '/icon.svg',
  '/apple-touch-icon.png',
  '/manifest.json',
];

const protectedPaths = [
  '/dashboard',
  '/pelanggan',
  '/tarif',
  '/tagihan',
  '/pembayaran',
  '/tunggakan',
  '/setoran',
  '/kas',
  '/laporan',
  '/keluhan',
  '/pengangkutan',
  '/penyuluhan',
  '/pengumuman',
  '/audit',
  '/settings',
  '/portal',
];

function isPublicPath(path: string): boolean {
  return publicPaths.some((p) => path === p || path.startsWith(p + '/'));
}

function isProtectedPath(path: string): boolean {
  return protectedPaths.some((p) => path === p || path.startsWith(p + '/'));
}

interface SessionUser {
  id: string;
  email: string;
  name: string;
  role?: string;
  [key: string]: unknown;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  if (isProtectedPath(pathname)) {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session || !session.user) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    const user = session.user as SessionUser;
    const response = NextResponse.next();
    response.headers.set('x-user-id', user.id);
    response.headers.set('x-user-role', user.role ?? 'warga');
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api/auth|_next/static|_next/image|favicon.ico|icon.svg|apple-touch-icon.png|manifest.json).*)',
  ],
};
