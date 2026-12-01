import { createHmac, timingSafeEqual } from 'node:crypto';

import { getEnv } from '@/env';

function signatureFor(jobId: string, userId: string, expiresAt: number): string {
  return createHmac('sha256', getEnv().BETTER_AUTH_SECRET)
    .update(`${jobId}.${userId}.${expiresAt}`)
    .digest('base64url');
}

export function createReportExportDownloadToken(
  jobId: string,
  userId: string,
  expiresAt: Date
): string {
  const expiry = expiresAt.getTime();
  return `${expiry}.${signatureFor(jobId, userId, expiry)}`;
}

export function verifyReportExportDownloadToken(
  jobId: string,
  userId: string,
  token: string,
  now = Date.now()
): boolean {
  const [expiryValue, signature, ...extra] = token.split('.');
  if (!expiryValue || !signature || extra.length > 0) return false;
  const expiry = Number(expiryValue);
  if (!Number.isSafeInteger(expiry) || expiry <= now) return false;

  const expected = Buffer.from(signatureFor(jobId, userId, expiry));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
