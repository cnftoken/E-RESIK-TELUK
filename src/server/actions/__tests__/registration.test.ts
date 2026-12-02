import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PendaftaranWargaStatus, UserRole } from '@/lib/domain';

const mocks = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  listPendingResidentRegistrations: vi.fn(),
  reviewResidentRegistration: vi.fn(),
  submitResidentRegistration: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/auth-server', () => ({ getServerSession: mocks.getServerSession }));
vi.mock('@/server/services/registration', () => ({
  listPendingResidentRegistrations: mocks.listPendingResidentRegistrations,
  reviewResidentRegistration: mocks.reviewResidentRegistration,
  submitResidentRegistration: mocks.submitResidentRegistration,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('next/headers', () => ({ headers: vi.fn(async () => new Headers()) }));

import {
  listPendingWargaRegistrationsAction,
  registerWargaAction,
  reviewWargaRegistrationAction,
} from '../registration';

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
  mocks.listPendingResidentRegistrations.mockResolvedValue([]);
  mocks.reviewResidentRegistration.mockResolvedValue(undefined);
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

  it('does not expose historical pending requests to unauthenticated users', async () => {
    const result = await listPendingWargaRegistrationsAction();
    expect(result).toEqual({ error: 'Tidak berhak mengelola pendaftaran warga' });
    expect(mocks.listPendingResidentRegistrations).not.toHaveBeenCalled();
  });

  it('requires a permitted administrator before reviewing historical requests', async () => {
    mocks.getServerSession.mockResolvedValue({
      user: { id: 'manager-id', role: UserRole.SEKRETARIS },
    });
    const result = await reviewWargaRegistrationAction(
      'b08b4f3e-01b5-48c4-8e38-0fa2bcb5bcab',
      PendaftaranWargaStatus.APPROVED
    );
    expect(result).toEqual({ success: true });
    expect(mocks.reviewResidentRegistration).toHaveBeenCalledWith(
      'b08b4f3e-01b5-48c4-8e38-0fa2bcb5bcab',
      PendaftaranWargaStatus.APPROVED,
      'manager-id',
      UserRole.SEKRETARIS
    );
  });
});
