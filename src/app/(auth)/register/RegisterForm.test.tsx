import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  registerWargaAction: vi.fn(),
}));

vi.mock('@/server/actions/registration', () => ({
  registerWargaAction: mocks.registerWargaAction,
}));

import { RegisterForm } from './RegisterForm';

afterEach(cleanup);

describe('resident registration form', () => {
  it('submits the registration request and explains admin approval', async () => {
    mocks.registerWargaAction.mockResolvedValue({
      success: 'Akun menunggu persetujuan administrator',
    });
    render(
      <RegisterForm categories={[{ id: 'kategori-umum', nama: 'Rumah Tangga' }]} />
    );

    expect(screen.queryByLabelText(/NIK/i)).toBeNull();
    fireEvent.change(screen.getByLabelText('Nama lengkap'), {
      target: { value: 'Warga Teluk' },
    });
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'warga@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Kategori warga'), {
      target: { value: 'kategori-umum' },
    });
    fireEvent.change(screen.getByLabelText('Nomor pelanggan'), {
      target: { value: 'PLG-001' },
    });
    fireEvent.change(screen.getByLabelText('Kata sandi'), {
      target: { value: 'secure-password' },
    });
    fireEvent.change(screen.getByLabelText('Konfirmasi kata sandi'), {
      target: { value: 'secure-password' },
    });
    const form = document.querySelector('form');
    if (!form) throw new Error('Registration form not rendered');
    fireEvent.submit(form);

    const status = await screen.findByRole('status');
    expect(status.textContent).toContain('Akun menunggu persetujuan administrator');
    expect(mocks.registerWargaAction).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: /kembali ke masuk/i }).getAttribute('href')).toBe(
      '/login'
    );
  });
});
