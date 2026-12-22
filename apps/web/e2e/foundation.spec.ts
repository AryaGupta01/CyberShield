import { expect, test } from '@playwright/test';

test.describe('CyberShield Phase 0 Foundation E2E', () => {
  test('renders landing shell and navigates to login and register', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('CyberShield')).toBeVisible();
    await expect(page.getByText('Phase 0 Foundation')).toBeVisible();

    await page.getByRole('link', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Sign in to CyberShield' })).toBeVisible();

    await page.getByRole('link', { name: 'Create account' }).click();
    await expect(page.getByRole('heading', { name: 'Create CyberShield account' })).toBeVisible();
  });

  test('renders dev component preview page', async ({ page }) => {
    await page.goto('/dev/components');
    await expect(page.getByText('Design System Preview (Development Only)')).toBeVisible();
  });
});

