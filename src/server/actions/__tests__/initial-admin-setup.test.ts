import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createInitialAdminAction } from '@/server/actions/initial-admin-setup';
import { createInitialAdmin } from '@/server/services/initial-admin-setup';

vi.mock('@/server/services/initial-admin-setup', () => ({
  createInitialAdmin: vi.fn(),
}));

const createInitialAdminMock = vi.mocked(createInitialAdmin);

function formData(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

beforeEach(() => vi.clearAllMocks());

describe('createInitialAdminAction', () => {
  it('menolak kata sandi yang lebih pendek dari 12 karakter', async () => {
    const result = await createInitialAdminAction(
      {},
      formData({
        name: 'Ketua',
        email: 'ketua@example.test',
        password: 'short',
        confirmPassword: 'short',
      })
    );

    expect(result.error).toContain('12 karakter');
    expect(createInitialAdminMock).not.toHaveBeenCalled();
  });

  it('menormalisasi email dan membuat akun ketika setup masih terbuka', async () => {
    createInitialAdminMock.mockResolvedValue(true);

    const result = await createInitialAdminAction(
      {},
      formData({
        name: 'Ketua',
        email: ' KETUA@EXAMPLE.TEST ',
        password: 'a-secure-password',
        confirmPassword: 'a-secure-password',
      })
    );

    expect(result).toEqual({ success: true });
    expect(createInitialAdminMock).toHaveBeenCalledWith({
      name: 'Ketua',
      email: 'ketua@example.test',
      password: 'a-secure-password',
    });
  });

  it('menampilkan status tertutup jika akun lain lebih dahulu terdaftar', async () => {
    createInitialAdminMock.mockResolvedValue(false);

    const result = await createInitialAdminAction(
      {},
      formData({
        name: 'Ketua',
        email: 'ketua@example.test',
        password: 'a-secure-password',
        confirmPassword: 'a-secure-password',
      })
    );

    expect(result.error).toContain('Setup sudah ditutup');
  });
});
