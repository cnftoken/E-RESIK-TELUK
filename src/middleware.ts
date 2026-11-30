import { NextResponse } from 'next/server';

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

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname) || !isProtectedPath(pathname)) {
    return NextResponse.next();
  }

  // Edge middleware must not import Better Auth or Node.js modules.
  // This cookie-presence check is only an early redirect; the actual
  // session is verified in the server-side layouts and route handlers.
  const hasSessionCookie =
    request.cookies.has('better-auth.session_token') ||
    request.cookies.has('__Secure-better-auth.session_token');

  if (!hasSessionCookie) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api/auth|_next/static|_next/image|favicon.ico|icon.svg|apple-touch-icon.png|manifest.json).*)',
  ],
};
