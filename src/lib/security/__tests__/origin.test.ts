import { describe, expect, it } from 'vitest';

import { isSameOriginRequest } from '@/lib/security/origin';

describe('same-origin request validation (NFR-SEC)', () => {
  it('accepts requests with an exact matching origin', () => {
    expect(
      isSameOriginRequest(
        new Request('https://app.example.test/api/laporan/export', {
          method: 'POST',
          headers: { Origin: 'https://app.example.test' },
        })
      )
    ).toBe(true);
  });

  it('rejects missing, null, malformed, and cross-origin origins', () => {
    expect(isSameOriginRequest(new Request('https://app.example.test/api/laporan/export'))).toBe(
      false
    );
    expect(
      isSameOriginRequest(
        new Request('https://app.example.test/api/laporan/export', {
          headers: { Origin: 'null' },
        })
      )
    ).toBe(false);
    expect(
      isSameOriginRequest(
        new Request('https://app.example.test/api/laporan/export', {
          headers: { Origin: 'https://attacker.example.test' },
        })
      )
    ).toBe(false);
  });
});
