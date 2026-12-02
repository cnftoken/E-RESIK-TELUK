import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  listPengumumanAction: vi.fn(),
  listWilayahDropdownAction: vi.fn(),
  listKategoriDropdownAction: vi.fn(),
}));

vi.mock('@/lib/auth-server', () => ({
  getServerSession: mocks.getServerSession,
}));
vi.mock('@/server/actions/pengumuman-list', () => ({
  listPengumumanAction: mocks.listPengumumanAction,
}));
vi.mock('@/server/actions/wilayah-list', () => ({
  listWilayahDropdownAction: mocks.listWilayahDropdownAction,
}));
vi.mock('@/server/actions/kategori-list', () => ({
  listKategoriDropdownAction: mocks.listKategoriDropdownAction,
}));
vi.mock('./PengumumanForm', () => ({
  PengumumanForm: () => null,
}));

import PengumumanPage from './page';

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getServerSession.mockResolvedValue({ user: { role: 'ketua' } });
  mocks.listPengumumanAction.mockResolvedValue({ rows: [], total: 51 });
  mocks.listWilayahDropdownAction.mockResolvedValue({ wilayah: [] });
  mocks.listKategoriDropdownAction.mockResolvedValue({ kategori: [] });
});

describe('pengumuman page search params', () => {
  it('FR-PGM-01: uses the requested page from the App Router props object', async () => {
    render(await PengumumanPage({ searchParams: Promise.resolve({ page: '2' }) }));

    expect(mocks.listPengumumanAction).toHaveBeenCalledWith({ page: 2, pageSize: 25 });
  });
});
