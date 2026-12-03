import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { SetoranStatus, UserRole } from '@/lib/domain';
import { createSetoran, rejectSetoran } from '@/server/actions/setoran';
import { withAudit } from '@/server/services/audit';
import { formatWIB } from '@/lib/wib';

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


describe('setoran submission and pending payment cancellation', () => {
  it('does not submit a draft containing a payment with a pending cancellation request', async () => {
    const makeQuery = (rows: unknown[], awaitOn: 'limit' | 'for') => {
      const query: Record<string, unknown> = {};
      for (const method of ['from', 'where', 'for', 'limit']) {
        query[method] = vi.fn().mockReturnValue(query);
      }
      query[awaitOn] = vi.fn().mockResolvedValue(rows);
      return query;
    };
    const transaction = {
      select: vi
        .fn()
        .mockReturnValueOnce(makeQuery([], 'limit'))
        .mockReturnValueOnce(makeQuery([{ id: 'payment-id', nominal: 50000n }], 'for'))
        .mockReturnValueOnce(makeQuery([{ id: 'pending-request-id' }], 'limit')),
      insert: vi.fn(),
      update: vi.fn(),
    };

    sessionMock.mockResolvedValue({
      user: { id: 'officer-id', role: UserRole.SEKSI_IURAN },
    } as Awaited<ReturnType<typeof getServerSession>>);
    mocks.transaction.mockImplementation(async (callback) => callback(transaction));

    const formData = new FormData();
    formData.set('periode', formatWIB(new Date(), 'yyyy-MM'));
    formData.append('pembayaranIds', '123e4567-e89b-42d3-a456-426614174000');
    formData.set('totalDisetor', '50000');

    await expect(createSetoran(formData)).resolves.toEqual({
      error:
        'Pembayaran dengan permintaan pembatalan tertunda tidak dapat diserahkan sebagai setoran.',
    });
    expect(transaction.insert).not.toHaveBeenCalled();
    expect(transaction.update).not.toHaveBeenCalled();
  });
});
