import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import { createRouteAction, publishScheduleAction } from '@/server/actions/operasional';

const mocks = vi.hoisted(() => ({
  createRoute: vi.fn(),
  publishTransportSchedule: vi.fn(),
}));

vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/server/services/operasional', () => ({
  addEducationParticipant: vi.fn(),
  createEducationActivity: vi.fn(),
  createFieldStaff: vi.fn(),
  createOperationalIssue: vi.fn(),
  createRoute: mocks.createRoute,
  createTransportSchedule: vi.fn(),
  createVehicle: vi.fn(),
  publishTransportSchedule: mocks.publishTransportSchedule,
  recordTransportRealization: vi.fn(),
  setOperationalAssetActive: vi.fn(),
  updateEducationAttendance: vi.fn(),
  updateEducationStatus: vi.fn(),
  updateOperationalIssue: vi.fn(),
}));
vi.mock('@/server/services/operasional-dokumentasi', () => ({
  uploadEducationDocumentation: vi.fn(),
  uploadTransportDocumentation: vi.fn(),
}));

const sessionMock = vi.mocked(getServerSession);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createRoute.mockResolvedValue('route-id');
  mocks.publishTransportSchedule.mockResolvedValue(undefined);
});

describe('operational actions region authorization', () => {
  it('binds route creation to the signed-in officer region', async () => {
    sessionMock.mockResolvedValue({
      user: {
        id: 'officer-id',
        role: UserRole.SEKSI_OPERASIONAL,
        wilayahId: '123e4567-e89b-42d3-a456-426614174000',
      },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const formData = new FormData();
    formData.set('kode', 'R-01');
    formData.set('nama', 'Rute 01');
    formData.set('wilayahId', '123e4567-e89b-42d3-a456-426614174000');

    const result = await createRouteAction({}, formData);

    expect(result).toEqual({ success: 'Rute berhasil ditambahkan.' });
    expect(mocks.createRoute).toHaveBeenCalledWith(
      {
        kode: 'R-01',
        nama: 'Rute 01',
        deskripsi: null,
        wilayahId: '123e4567-e89b-42d3-a456-426614174000',
      },
      'officer-id',
      '123e4567-e89b-42d3-a456-426614174000'
    );
  });

  it('rejects operational officers without an assigned region', async () => {
    sessionMock.mockResolvedValue({
      user: { id: 'officer-id', role: UserRole.SEKSI_OPERASIONAL },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const formData = new FormData();
    formData.set('kode', 'R-01');
    formData.set('nama', 'Rute 01');
    formData.set('wilayahId', '123e4567-e89b-42d3-a456-426614174000');

    expect(await createRouteAction({}, formData)).toEqual({
      error: 'Tidak berhak mengakses',
    });
    expect(mocks.createRoute).not.toHaveBeenCalled();
  });

  it('passes the assigned region to schedule publication', async () => {
    sessionMock.mockResolvedValue({
      user: {
        id: 'officer-id',
        role: UserRole.SEKSI_OPERASIONAL,
        wilayahId: '123e4567-e89b-42d3-a456-426614174000',
      },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const formData = new FormData();
    formData.set('id', '123e4567-e89b-42d3-a456-426614174000');

    const result = await publishScheduleAction({}, formData);

    expect(result).toEqual({ success: 'Jadwal berhasil dipublikasikan.' });
    expect(mocks.publishTransportSchedule).toHaveBeenCalledWith(
      '123e4567-e89b-42d3-a456-426614174000',
      'officer-id',
      '123e4567-e89b-42d3-a456-426614174000'
    );
  });
});
