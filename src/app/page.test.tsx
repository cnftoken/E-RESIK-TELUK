import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  isInitialAdminSetupAvailable: vi.fn(),
}));

vi.mock('@/lib/auth-server', () => ({
  getServerSession: mocks.getServerSession,
}));
vi.mock('@/server/services/initial-admin-setup', () => ({
  isInitialAdminSetupAvailable: mocks.isInitialAdminSetupAvailable,
}));

import HomePage, { metadata } from './page';

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getServerSession.mockResolvedValue(null);
});

describe('public home page', () => {
  it('overrides the private application robots policy for the public landing page', () => {
    expect(metadata.robots).toEqual({ index: true, follow: true });
    expect(metadata.description).toContain('warga Kelurahan Teluk');
    expect(metadata.title).toMatchObject({
      absolute: 'Portal Layanan Warga | KPP MULIA SEJATI by E-RESIK-TELUK',
    });
  });

  it('directs residents to their portal and offers setup while no users exist', async () => {
    mocks.isInitialAdminSetupAvailable.mockResolvedValue(true);

    render(await HomePage());

    expect(screen.getAllByText('KPP MULIA SEJATI')).toHaveLength(3);
    expect(screen.getAllByText('by E-RESIK-TELUK')).toHaveLength(3);
    const portalLinks = screen.getAllByRole('link', { name: /buka portal warga/i });
    expect(portalLinks).toHaveLength(2);
    for (const link of portalLinks) {
      expect(link.getAttribute('href')).toBe('/login?callbackUrl=%2Fportal');
    }
    expect(
      screen.getByRole('link', { name: /periksa informasi layanan/i }).getAttribute('href')
    ).toBe('/login?callbackUrl=%2Fportal');
    expect(screen.getByRole('link', { name: 'Daftar' }).getAttribute('href')).toBe('/register');
    expect(screen.getAllByRole('link', { name: /daftar akun warga/i })).toHaveLength(2);
    expect(screen.getAllByRole('link', { name: 'Setup admin pertama' })).toHaveLength(2);
  });

  it('does not expose initial setup links after users exist', async () => {
    mocks.isInitialAdminSetupAvailable.mockResolvedValue(false);

    render(await HomePage());

    expect(screen.queryByRole('link', { name: 'Setup admin pertama' })).toBeNull();
  });
});
