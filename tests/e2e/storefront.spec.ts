import { test, expect } from '@playwright/test';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

for (const vp of VIEWPORTS) {
  test.describe(`Nafasat E2E Storefront (${vp.name} ${vp.width}x${vp.height})`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('renders homepage cleanly with zero horizontal overflow, working search, bag drawer, account portal, and admin login modal', async ({
      page,
    }) => {
      const pageErrors: string[] = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));

      await page.goto('/');
      await expect(page.getByRole('heading', { name: 'NAFASAT' })).toBeVisible();

      // Check horizontal overflow
      const hasOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth;
      });
      expect(hasOverflow).toBe(false);

      // Search modal opens and closes with Escape
      await page.getByRole('button', { name: 'Search' }).click();
      await expect(page.getByRole('dialog', { name: 'Search Products' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name: 'Search Products' })).toBeHidden();

      // Cart drawer opens and closes
      await page.getByRole('button', { name: 'Cart' }).click();
      await expect(page.getByRole('dialog', { name: 'Shopping Bag' })).toBeVisible();
      await page.getByRole('button', { name: 'Close Shopping Bag' }).click();

      // Account portal opens and closes
      await page.getByRole('button', { name: 'Account' }).click();
      await expect(page.getByRole('dialog', { name: 'Patron Account Portal' })).toBeVisible();
      await page.getByRole('button', { name: 'Close Account Modal' }).click();

      // Admin portal shows Email/Password login only (no PIN/Google bypass)
      if (vp.width < 1024) {
        await page.getByRole('button', { name: 'Toggle Navigation Menu' }).click();
        await page.getByRole('button', { name: 'Admin Dashboard' }).click();
      } else {
        await page.getByRole('button', { name: 'Admin Portal' }).click();
      }

      const adminDialog = page.getByRole('dialog', { name: 'Nafasat Administrator Portal' });
      await expect(adminDialog).toBeVisible();
      await expect(adminDialog.getByText('Administrator Authentication')).toBeVisible();
      await expect(adminDialog.getByPlaceholder('admin@nafasat.pk')).toBeVisible();
      await expect(adminDialog.getByText(/PIN/i)).toHaveCount(0);
      await adminDialog.getByRole('button', { name: 'Close Admin' }).click();

      expect(pageErrors).toEqual([]);
    });
  });
}
