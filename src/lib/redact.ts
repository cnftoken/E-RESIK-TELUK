export function redactNIK(nik: string): string {
  if (!nik || nik.length !== 16) return '****';
  return `****${nik.slice(-4)}`;
}

export function redactEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '****';
  const maskedLocal =
    local.length <= 2
      ? '*'.repeat(local.length)
      : local[0] + '*'.repeat(local.length - 2) + local[local.length - 1];
  return `${maskedLocal}@${domain}`;
}

export function redactPhone(phone: string): string {
  if (!phone) return '****';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '****';
  return `****${digits.slice(-4)}`;
}

export function redactToken(token: string): string {
  if (!token) return '****';
  if (token.length <= 8) return '****';
  return `${token.slice(0, 4)}****${token.slice(-4)}`;
}

export function redactObject<T extends Record<string, unknown>>(obj: T, fields: Array<keyof T>): T {
  const result = { ...obj } as Record<string, unknown>;
  for (const field of fields) {
    const key = String(field);
    if (key in result) {
      const value = result[key];
      if (typeof value === 'string') {
        const lowerKey = key.toLowerCase();
        if (lowerKey === 'nik') {
          result[key] = redactNIK(value);
        } else if (lowerKey === 'email') {
          result[key] = redactEmail(value);
        } else if (lowerKey === 'phone' || lowerKey === 'notelp' || lowerKey === 'phonenumber') {
          result[key] = redactPhone(value);
        } else if (
          lowerKey.includes('token') ||
          lowerKey.includes('password') ||
          lowerKey.includes('secret') ||
          lowerKey.includes('apikey')
        ) {
          result[key] = redactToken(value);
        } else {
          result[key] = '****';
        }
      }
    }
  }
  return result as T;
}

export const SENSITIVE_FIELDS = [
  'nik',
  'NIK',
  'nikEncrypted',
  'nikIv',
  'nikAuthTag',
  'password',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'idToken',
  'secret',
  'apiKey',
  'email',
  'EMAIL',
  'phone',
  'noTelp',
  'phoneNumber',
] as const;
