import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requestPasswordReset: vi.fn(),
}));

vi.mock('@/db', () => ({ db: {} }));
vi.mock('@/lib/auth', () => ({
  auth: { api: { requestPasswordReset: mocks.requestPasswordReset } },
}));
vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));

import { sendResetPasswordAction } from '../auth';

describe('sendResetPasswordAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://eresik.example');
    mocks.requestPasswordReset.mockResolvedValue({ status: true });
  });

  it('uses the reset-password App Router path for Better Auth callbacks', async () => {
    const formData = new FormData();
    formData.set('email', 'resident@example.com');

    const result = await sendResetPasswordAction(formData);

    expect(result).toHaveProperty('success');
    expect(mocks.requestPasswordReset).toHaveBeenCalledWith(
      {
        body: {
          email: 'resident@example.com',
          redirectTo: 'https://eresik.example/reset-password',
        },
        headers: {},
      }
    );
  });
});
