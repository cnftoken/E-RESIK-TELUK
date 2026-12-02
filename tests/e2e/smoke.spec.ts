import { expect, test } from '@playwright/test';

test.describe('application smoke tests', () => {
  test('login page renders KPP MULIA SEJATI identity and form', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByRole('heading', { name: /KPP MULIA SEJATI/ })).toBeVisible();
    await expect(page.getByText('by E-RESIK-TELUK')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Masuk ke Akun' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Kata Sandi')).toBeVisible();
  });

  test('health endpoint confirms database connectivity', async ({ request }) => {
    const response = await request.get('/api/health');

    expect(response.status()).toBe(200);
    await expect(response).toBeOK();
    await expect(response.json()).resolves.toMatchObject({ status: 'healthy' });
  });
});
