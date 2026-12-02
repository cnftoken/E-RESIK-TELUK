import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  lock: vi.fn(),
  passwordHash: vi.fn(),
  selectLimit: vi.fn(),
  transaction: vi.fn(),
  values: vi.fn(),
}));

vi.mock('@/db', () => ({
  db: {
    transaction: mocks.transaction,
  },
}));
vi.mock('better-auth/crypto', () => ({
  hashPassword: mocks.passwordHash,
}));

import { accounts, users } from '@/db/schema';
import { UserRole } from '@/lib/domain';
import { createInitialAdmin } from '@/server/services/initial-admin-setup';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.passwordHash.mockResolvedValue('hashed-password');
  mocks.values.mockResolvedValue(undefined);
  mocks.insert.mockReturnValue({ values: mocks.values });
  mocks.transaction.mockImplementation(async (callback: (tx: object) => Promise<boolean>) =>
    callback({
      execute: mocks.lock,
      select: () => ({ from: () => ({ limit: mocks.selectLimit }) }),
      insert: mocks.insert,
    })
  );
});

describe('createInitialAdmin', () => {
  it('creates a Ketua and credential only after acquiring the database lock', async () => {
    mocks.selectLimit.mockResolvedValue([]);

    const created = await createInitialAdmin({
      email: 'ketua@example.test',
      name: 'Ketua',
      password: 'a-secure-password',
    });

    expect(created).toBe(true);
    expect(mocks.lock).toHaveBeenCalledOnce();
    expect(mocks.selectLimit).toHaveBeenCalledOnce();
    expect(mocks.passwordHash).toHaveBeenCalledWith('a-secure-password');
    expect(mocks.insert).toHaveBeenNthCalledWith(1, users);
    expect(mocks.insert).toHaveBeenNthCalledWith(2, accounts);

    const user = mocks.values.mock.calls[0]?.[0];
    const account = mocks.values.mock.calls[1]?.[0];
    expect(user).toMatchObject({
      email: 'ketua@example.test',
      name: 'Ketua',
      role: UserRole.KETUA,
      isActive: true,
      emailVerified: true,
    });
    expect(account).toMatchObject({
      userId: user.id,
      accountId: user.id,
      providerId: 'credential',
      password: 'hashed-password',
    });
  });

  it('does not create another administrator once any user exists', async () => {
    mocks.selectLimit.mockResolvedValue([{ id: 'existing-user-id' }]);

    const created = await createInitialAdmin({
      email: 'ketua@example.test',
      name: 'Ketua',
      password: 'a-secure-password',
    });

    expect(created).toBe(false);
    expect(mocks.passwordHash).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});
