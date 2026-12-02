import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import ResetPasswordPage from './page';

afterEach(cleanup);

describe('reset password page', () => {
  it('passes the App Router token to the reset form', async () => {
    render(
      await ResetPasswordPage({
        searchParams: Promise.resolve({ token: 'valid-reset-token' }),
      })
    );

    const tokenField = document.querySelector<HTMLInputElement>('input[name="token"]');
    expect(tokenField?.value).toBe('valid-reset-token');
    expect(screen.queryByText(/token reset tidak ditemukan/i)).toBeNull();
  });
});
