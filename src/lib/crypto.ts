import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'crypto';

import { env } from '@/env';

const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32;
const IV_LENGTH = 12;
const CURRENT_KEY_VERSION = 1;

function getEncryptionKey(): Buffer {
  const base64Key = env.ENCRYPTION_KEY;
  const key = Buffer.from(base64Key, 'base64');
  if (key.length !== KEY_LENGTH) {
    throw new Error(`ENCRYPTION_KEY must be ${KEY_LENGTH} bytes (base64 encoded)`);
  }
  return key;
}

export interface EncryptedData {
  ciphertext: string;
  iv: string;
  authTag: string;
  keyVersion: number;
}

export function encrypt(plaintext: string): EncryptedData {
  const key = getEncryptionKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: ciphertext.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    keyVersion: CURRENT_KEY_VERSION,
  };
}

export function decrypt(data: EncryptedData): string {
  const key = getEncryptionKey();
  const iv = Buffer.from(data.iv, 'base64');
  const ciphertext = Buffer.from(data.ciphertext, 'base64');
  const authTag = Buffer.from(data.authTag, 'base64');

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

  return plaintext.toString('utf8');
}

export function normalizePhoneNumber(input: string): string {
  const digits = input.replace(/\D/g, '');
  const normalized = digits.startsWith('62')
    ? `0${digits.slice(2)}`
    : digits.startsWith('8')
      ? `0${digits}`
      : digits;
  if (!/^08\d{8,11}$/.test(normalized)) {
    throw new Error('Nomor telepon harus diawali 08 dan berisi 10–13 digit');
  }
  return normalized;
}

export function hashNIK(nik: string): string {
  if (!/^\d{16}$/.test(nik)) throw new Error('NIK must be 16 digits');
  return createHmac('sha256', env.BETTER_AUTH_SECRET).update(`nik:${nik}`).digest('hex');
}

export function hashPhoneNumber(phone: string): string {
  return createHmac('sha256', env.BETTER_AUTH_SECRET)
    .update(`phone:${normalizePhoneNumber(phone)}`)
    .digest('hex');
}

export function encryptNIK(nik: string): EncryptedData {
  if (!/^\d{16}$/.test(nik)) {
    throw new Error('NIK must be 16 digits');
  }
  return encrypt(nik);
}

export function decryptNIK(data: EncryptedData): string {
  return decrypt(data);
}

export function maskNIK(nik: string): string {
  if (nik.length !== 16) return '****';
  return `****${nik.slice(-4)}`;
}

export function maskEncryptedNIK(data: EncryptedData): string {
  try {
    const decrypted = decrypt(data);
    return maskNIK(decrypted);
  } catch {
    return '****';
  }
}

export function generateEncryptionKey(): string {
  const key = randomBytes(KEY_LENGTH);
  return key.toString('base64');
}

export function generateInvitationToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('base64url');
  const tokenHash = createHash('sha256').update(token).digest('base64');
  return { token, tokenHash };
}

export function verifyInvitationToken(token: string, tokenHash: string): boolean {
  const computedHash = createHash('sha256').update(token).digest('base64');
  return computedHash === tokenHash;
}
