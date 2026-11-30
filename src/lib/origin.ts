import { env } from '@/env';

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) {
    return request.headers.get('sec-fetch-site') !== 'cross-site';
  }

  try {
    const originUrl = new URL(origin);
    const allowed = new Set<string>([env.NEXT_PUBLIC_APP_URL]);
    if (env.VERCEL_URL) {
      allowed.add(`https://${env.VERCEL_URL}`);
    }
    if (originUrl.host === request.headers.get('host')) {
      return true;
    }
    return allowed.has(originUrl.origin);
  } catch {
    return false;
  }
}
