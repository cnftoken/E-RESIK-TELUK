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
  email: 'WARGA@EXAMPLE.TEST',
  password: 'secure-password',
  confirmPassword: 'secure-password',
  nomorPelanggan: 'nomor-bebas',
  kategoriId: 'b08b4f3e-01b5-48c4-8e38-0fa2bcb5bcab',
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getServerSession.mockResolvedValue(null);
  mocks.submitResidentRegistration.mockResolvedValue({ success: 'Menunggu persetujuan' });
  mocks.listPendingResidentRegistrations.mockResolvedValue([]);
  mocks.reviewResidentRegistration.mockResolvedValue(undefined);
});

describe('resident registration actions', () => {
  it('allows registration without a customer number', async () => {
    const result = await registerWargaAction(
      registrationForm({ ...validRegistration, nomorPelanggan: '' })
    );

    expect(result).toEqual({ success: 'Menunggu persetujuan' });
    expect(mocks.submitResidentRegistration).toHaveBeenCalledWith(
      {
        name: 'Warga Teluk',
        email: 'warga@example.test',
        password: 'secure-password',
        kategoriId: 'b08b4f3e-01b5-48c4-8e38-0fa2bcb5bcab',
      },
      expect.any(Headers)
    );
  });

  it('does not allow an authenticated user to submit a public registration', async () => {
    mocks.getServerSession.mockResolvedValue({ user: { id: 'existing-user' } });

    const result = await registerWargaAction(registrationForm(validRegistration));

    expect(result).toHaveProperty('error');
    expect(mocks.submitResidentRegistration).not.toHaveBeenCalled();
  });

  it('normalizes email and passes customer number as optional information', async () => {
    const result = await registerWargaAction(registrationForm(validRegistration));

    expect(result).toEqual({ success: 'Menunggu persetujuan' });
    expect(mocks.submitResidentRegistration).toHaveBeenCalledWith(
      {
        name: 'Warga Teluk',
        email: 'warga@example.test',
        password: 'secure-password',
        nomorPelanggan: 'NOMOR-BEBAS',
        kategoriId: 'b08b4f3e-01b5-48c4-8e38-0fa2bcb5bcab',
      },
      expect.any(Headers)
    );
  });

  it('does not expose pending requests to unauthenticated users', async () => {
    mocks.getServerSession.mockResolvedValue(null);

    const result = await listPendingWargaRegistrationsAction();

    expect(result).toEqual({ error: 'Tidak berhak mengelola pendaftaran warga' });
    expect(mocks.listPendingResidentRegistrations).not.toHaveBeenCalled();
  });

  it('requires a permitted administrator before approving a registration', async () => {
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
