import { beforeEach, describe, expect, it, vi } from 'vitest';


const mocks = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  submitResidentRegistration: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/auth-server', () => ({ getServerSession: mocks.getServerSession }));
vi.mock('@/server/services/registration', () => ({
  submitResidentRegistration: mocks.submitResidentRegistration,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('next/headers', () => ({ headers: vi.fn(async () => new Headers()) }));

import { registerWargaAction } from '../registration';

function registrationForm(values: Record<string, string>): FormData {
  const formData = new FormData();
  for (const [key, value] of Object.entries(values)) formData.set(key, value);
  return formData;
}

const validRegistration = {
  name: 'Warga Teluk',
  nik: '1234567890123456',
  alamat: 'Jalan Teluk No. 1',
  rt: '001',
  rw: '002',
  wilayahId: 'b08b4f3e-01b5-48c4-8e38-0fa2bcb5bcab',
  kategoriId: 'a08b4f3e-01b5-48c4-8e38-0fa2bcb5bcab',
  noTelp: '081234567890',
  email: 'WARGA@EXAMPLE.TEST',
  password: 'secure-password',
  confirmPassword: 'secure-password',
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getServerSession.mockResolvedValue(null);
  mocks.submitResidentRegistration.mockResolvedValue({ success: 'Pendaftaran berhasil' });
});

describe('customer self-registration actions', () => {
  it('validates and submits all customer fields', async () => {
    const result = await registerWargaAction(registrationForm(validRegistration));
    expect(result).toEqual({ success: 'Pendaftaran berhasil' });
    expect(mocks.submitResidentRegistration).toHaveBeenCalledWith(
      {
        name: 'Warga Teluk',
        nik: '1234567890123456',
        alamat: 'Jalan Teluk No. 1',
        rt: '001',
        rw: '002',
        wilayahId: 'b08b4f3e-01b5-48c4-8e38-0fa2bcb5bcab',
        kategoriId: 'a08b4f3e-01b5-48c4-8e38-0fa2bcb5bcab',
        noTelp: '081234567890',
        email: 'warga@example.test',
        password: 'secure-password',
      },
      expect.any(Headers)
    );
  });

  it('rejects a phone number that does not begin with 08', async () => {
    const result = await registerWargaAction(
      registrationForm({ ...validRegistration, noTelp: '6281234567890' })
    );
    expect(result).toHaveProperty('error');
    expect(mocks.submitResidentRegistration).not.toHaveBeenCalled();
  });

  it('does not allow an authenticated user to submit a public registration', async () => {
    mocks.getServerSession.mockResolvedValue({ user: { id: 'existing-user' } });
    const result = await registerWargaAction(registrationForm(validRegistration));
    expect(result).toHaveProperty('error');
    expect(mocks.submitResidentRegistration).not.toHaveBeenCalled();
  });


});
