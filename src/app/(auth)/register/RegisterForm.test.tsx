import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ registerWargaAction: vi.fn() }));
vi.mock('@/server/actions/registration', () => ({
  registerWargaAction: mocks.registerWargaAction,
}));

import { RegisterForm } from './RegisterForm';

afterEach(cleanup);

describe('customer self-registration form', () => {
  it('submits complete customer data and displays the permanent customer number', async () => {
    mocks.registerWargaAction.mockResolvedValue({
      success:
        'Pendaftaran berhasil. Nomor pelanggan Anda: 081234567890. Akun sudah aktif, silakan login.',
    });
    render(
      <RegisterForm
        categories={[{ id: 'category-id', nama: 'Rumah Tangga' }]}
        regions={[{ id: 'region-id', kode: 'W01', nama: 'Wilayah 1' }]}
      />
    );

    const values: Record<string, string> = {
      'Nama Lengkap': 'Warga Teluk',
      NIK: '1234567890123456',
      Alamat: 'Jalan Teluk No. 1',
      RT: '001',
      RW: '002',
      Wilayah: 'region-id',
      'Kategori Pelanggan': 'category-id',
      'Nomor Telepon': '081234567890',
      Email: 'warga@example.test',
      Password: 'secure-password',
      'Konfirmasi Password': 'secure-password',
    };
    for (const [label, value] of Object.entries(values)) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }

    const form = document.querySelector('form');
    if (!form) throw new Error('Registration form not rendered');
    fireEvent.submit(form);

    const status = await screen.findByRole('status');
    expect(status.textContent).toContain('081234567890');
    expect(mocks.registerWargaAction).toHaveBeenCalledTimes(1);
    expect(mocks.registerWargaAction.mock.calls[0][0]).toBeInstanceOf(FormData);
  });
});
