import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { SetoranStatus, UserRole } from '@/lib/domain';
import { rejectSetoran } from '@/server/actions/setoran';
import { withAudit } from '@/server/services/audit';

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  withAudit: vi.fn(),
}));

vi.mock('@/db', () => ({
  db: {
    transaction: mocks.transaction,
  },
}));
vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/server/services/audit', () => ({ withAudit: mocks.withAudit }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const sessionMock = vi.mocked(getServerSession);
const withAuditMock = vi.mocked(withAudit);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('setoran segregation of duties', () => {
  it('does not allow Ketua to request corrections on a deposit they submitted', async () => {
    const selectQuery = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      for: vi.fn().mockResolvedValue([
        {
          id: 'setoran-id',
          petugasId: 'ketua-id',
          status: SetoranStatus.DIAJUKAN,
        },
      ]),
    };
    const transaction = {
      select: vi.fn().mockReturnValue(selectQuery),
      update: vi.fn(),
    };

    sessionMock.mockResolvedValue({
      user: { id: 'ketua-id', role: UserRole.KETUA },
    } as Awaited<ReturnType<typeof getServerSession>>);
    mocks.transaction.mockImplementation(async (callback) => callback(transaction));

    const formData = new FormData();
    formData.set('alasan', 'Perlu koreksi');

    await expect(rejectSetoran('setoran-id', formData)).resolves.toEqual({
      error: 'Pengaju setoran tidak boleh meminta perbaikan atas setoran sendiri.',
    });
    expect(transaction.update).not.toHaveBeenCalled();
    expect(withAuditMock).not.toHaveBeenCalled();
  });
});
