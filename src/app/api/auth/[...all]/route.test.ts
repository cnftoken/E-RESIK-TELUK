import { beforeEach, describe, expect, it, vi } from 'vitest';

const authHandlers = vi.hoisted(() => ({
  get: vi.fn(() => new Response('auth get')),
  post: vi.fn(() => new Response('auth post')),
}));

vi.mock('better-auth/next-js', () => ({
  toNextJsHandler: () => ({ GET: authHandlers.get, POST: authHandlers.post }),
}));
vi.mock('@/lib/auth', () => ({ auth: {} }));

import { GET, POST } from './route';

beforeEach(() => {
  authHandlers.get.mockClear();
  authHandlers.post.mockClear();
});

describe('Better Auth route', () => {
  it('menolak signup publik tanpa memanggil handler Better Auth', async () => {
    const response = await POST(
      new Request('http://localhost/api/auth/sign-up/email', { method: 'POST' })
    );

    expect(response.status).toBe(403);
    expect(authHandlers.post).not.toHaveBeenCalled();
  });

  it('tetap meneruskan login dan endpoint POST Better Auth lainnya', async () => {
    const request = new Request('http://localhost/api/auth/sign-in/email', { method: 'POST' });
    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(authHandlers.post).toHaveBeenCalledWith(request);
  });

  it('tetap meneruskan permintaan GET Better Auth', async () => {
    const request = new Request('http://localhost/api/auth/get-session');
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(authHandlers.get).toHaveBeenCalledWith(request);
  });
});
