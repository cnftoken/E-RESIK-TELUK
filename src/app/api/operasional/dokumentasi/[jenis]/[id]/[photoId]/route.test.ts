import { afterEach, describe, expect, it, vi } from 'vitest';

import { getServerSession } from '@/lib/auth-server';
import { getStorage } from '@/lib/storage';
import { userHasPermission } from '@/server/auth/access';
import { getStoredDocumentation } from '@/server/services/operasional-dokumentasi';

import { GET } from './route';

vi.mock('@/lib/auth-server', () => ({ getServerSession: vi.fn() }));
vi.mock('@/lib/storage', () => ({ getStorage: vi.fn() }));
vi.mock('@/server/auth/access', () => ({ userHasPermission: vi.fn() }));
vi.mock('@/server/services/operasional-dokumentasi', () => ({
  getStoredDocumentation: vi.fn(),
}));

const sessionMock = vi.mocked(getServerSession);
const storageMock = vi.mocked(getStorage);
const permissionMock = vi.mocked(userHasPermission);
const fileMock = vi.mocked(getStoredDocumentation);
const id = '8d5b0f9a-21f4-4c9f-b2d0-8f74c1e7e5e3';
const photoId = 'c0e4b45e-b3a8-4d22-bf8f-98c40f4f0b21';

afterEach(() => vi.clearAllMocks());

describe('GET /api/operasional/dokumentasi', () => {
  it('menolak permintaan tanpa sesi', async () => {
    sessionMock.mockResolvedValue(null);

    const response = await GET(new Request('http://localhost'), {
      params: Promise.resolve({ jenis: 'pengangkutan', id, photoId }),
    });

    expect(response.status).toBe(401);
    expect(fileMock).not.toHaveBeenCalled();
  });

  it('menolak referensi yang tidak valid', async () => {
    sessionMock.mockResolvedValue({
      user: { id, role: 'ketua' },
    } as Awaited<ReturnType<typeof getServerSession>>);

    const response = await GET(new Request('http://localhost'), {
      params: Promise.resolve({ jenis: 'invalid', id, photoId }),
    });

    expect(response.status).toBe(400);
    expect(fileMock).not.toHaveBeenCalled();
  });

  it('menolak pengguna yang tidak memiliki hak modul', async () => {
    sessionMock.mockResolvedValue({
      user: { id, role: 'warga' },
    } as Awaited<ReturnType<typeof getServerSession>>);
    permissionMock.mockReturnValue(false);

    const response = await GET(new Request('http://localhost'), {
      params: Promise.resolve({ jenis: 'pengangkutan', id, photoId }),
    });

    expect(response.status).toBe(403);
    expect(fileMock).not.toHaveBeenCalled();
    expect(storageMock).not.toHaveBeenCalled();
  });

  it('membatasi unduhan foto pengangkutan ke wilayah petugas operasional', async () => {
    sessionMock.mockResolvedValue({
      user: { id, role: 'seksi_operasional', wilayahId: 'region-a' },
    } as Awaited<ReturnType<typeof getServerSession>>);
    permissionMock.mockReturnValue(true);
    fileMock.mockResolvedValue(null);

    const response = await GET(new Request('http://localhost'), {
      params: Promise.resolve({ jenis: 'pengangkutan', id, photoId }),
    });

    expect(response.status).toBe(404);
    expect(fileMock).toHaveBeenCalledWith('pengangkutan', id, photoId, 'region-a');
  });

  it('menolak petugas operasional tanpa wilayah saat mengunduh foto', async () => {
    sessionMock.mockResolvedValue({
      user: { id, role: 'seksi_operasional' },
    } as Awaited<ReturnType<typeof getServerSession>>);
    permissionMock.mockReturnValue(true);

    const response = await GET(new Request('http://localhost'), {
      params: Promise.resolve({ jenis: 'pengangkutan', id, photoId }),
    });

    expect(response.status).toBe(403);
    expect(fileMock).not.toHaveBeenCalled();
  });

  it('menyajikan foto hanya melalui storage setelah otorisasi', async () => {
    sessionMock.mockResolvedValue({
      user: { id, role: 'ketua' },
    } as Awaited<ReturnType<typeof getServerSession>>);
    permissionMock.mockReturnValue(true);
    fileMock.mockResolvedValue({
      id: photoId,
      lokasi: 'private-storage-location',
      namaBerkas: 'foto-1.jpg',
      tipeKonten: 'image/jpeg',
      ukuranByte: 3,
    });
    storageMock.mockResolvedValue({
      put: vi.fn(),
      get: vi.fn().mockResolvedValue(
        new globalThis.ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new Uint8Array([0xff, 0xd8, 0xff]));
            controller.close();
          },
        })
      ),
      delete: vi.fn(),
    });

    const response = await GET(new Request('http://localhost'), {
      params: Promise.resolve({ jenis: 'pengangkutan', id, photoId }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await response.arrayBuffer()).toEqual(new Uint8Array([0xff, 0xd8, 0xff]).buffer);
  });
});
