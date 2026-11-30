import { describe, it, expect } from 'vitest';

import { encrypt, decrypt } from '@/lib/crypto';
import { formatRupiah } from '@/lib/rupiah';
import { nowWIB, formatWIB, getCurrentPeriod } from '@/lib/wib';

describe('lib/rupiah', () => {
  it('formats positive numbers correctly', () => {
    expect(formatRupiah(25000n)).toBe('Rp\u00A025.000');
    expect(formatRupiah(50000n)).toBe('Rp\u00A050.000');
    expect(formatRupiah(1000000n)).toBe('Rp\u00A01.000.000');
  });

  it('formats zero correctly', () => {
    expect(formatRupiah(0n)).toBe('Rp\u00A00');
  });
});

describe('lib/wib', () => {
  it('returns current time in WIB', () => {
    const now = nowWIB();
    expect(now).toBeInstanceOf(Date);
  });

  it('formats date in WIB', () => {
    const date = new Date('2024-01-15T10:30:00Z');
    const formatted = formatWIB(date, 'dd MMMM yyyy');
    expect(formatted).toContain('2024');
  });

  it('returns current period in YYYY-MM format', () => {
    const period = getCurrentPeriod();
    expect(period).toMatch(/^\d{4}-\d{2}$/);
  });
});

describe('lib/crypto', () => {
  it('encrypts and decrypts correctly', () => {
    const plaintext = '3273010101800001';
    const encrypted = encrypt(plaintext);
    expect(encrypted.ciphertext).toBeDefined();
    expect(encrypted.iv).toBeDefined();
    expect(encrypted.authTag).toBeDefined();
    expect(encrypted.keyVersion).toBe(1);

    const decrypted = decrypt(encrypted);
    expect(decrypted).toBe(plaintext);
  });
});
